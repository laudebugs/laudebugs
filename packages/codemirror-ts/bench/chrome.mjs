// Starts the demo server and a headless Chrome, and talks to the page over the DevTools protocol. No dependencies.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CANDIDATES = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  process.env.PROGRAMFILES && join(process.env.PROGRAMFILES, 'Google/Chrome/Application/chrome.exe'),
  process.env['PROGRAMFILES(X86)'] && join(process.env['PROGRAMFILES(X86)'], 'Google/Chrome/Application/chrome.exe'),
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// No single command may hang the run: a dead browser or a stuck page fails it instead.
const COMMAND_LIMIT_MS = 30_000;

/** Polls until `read` returns something truthy, or returns undefined after `ms`. */
export async function until(read, ms = 15_000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const value = await read();
    if (value) return value;
    await sleep(50);
  }
  return undefined;
}

/** CHROME_PATH if set, which must then exist; otherwise the usual places. */
function findChrome() {
  const places = process.env.CHROME_PATH ? [process.env.CHROME_PATH] : CANDIDATES;
  const found = places.find((path) => existsSync(path));
  if (!found) throw new Error(`Chrome was not found. Set CHROME_PATH. Looked in:\n  ${places.join('\n  ')}`);
  return found;
}

/** The built demo on a free port. */
export async function serveDemo() {
  const script = fileURLToPath(new URL('../demo/serve.mjs', import.meta.url));
  const server = spawn(process.execPath, [script], {
    env: { ...process.env, PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  let said = '';
  server.stdout.on('data', (data) => (said += data));
  const url = await until(() => said.match(/demo at (\S+)/)?.[1], 60_000);
  if (!url) {
    server.kill();
    throw new Error('the demo server did not start');
  }
  return { url, stop: () => server.kill() };
}

/** A headless Chrome with one page, and the errors the page and its workers report. */
export async function openBrowser() {
  const chrome = findChrome();
  const profile = mkdtempSync(join(tmpdir(), 'codemirror-ts-chrome-'));
  const process_ = spawn(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  const close = async () => {
    const gone = new Promise((resolve) => process_.once('exit', resolve));
    process_.kill();
    await Promise.race([gone, sleep(5000)]);
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch {
      // Windows may hold a file a moment longer; the profile is in the temporary folder.
    }
  };

  try {
    return { ...(await drive(profile, chrome)), close };
  } catch (error) {
    // Whatever went wrong, leave no browser and no profile behind.
    await close();
    throw error;
  }
}

/** Connects to the Chrome using `profile` and returns what drives its page. */
async function drive(profile, chrome) {
  const portFile = join(profile, 'DevToolsActivePort');
  // The port, then a path, once Chrome has finished writing both; until then Windows may refuse to let it be read.
  const readPort = () => {
    try {
      const [port, path] = readFileSync(portFile, 'utf8').split('\n');
      return path ? port : undefined;
    } catch {
      return undefined;
    }
  };
  const port = await until(readPort, 30_000);
  const listPages = async () =>
    (await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(5000) })).json()).find(
      (t) => t.type === 'page',
    );
  // Chrome may not be listening yet, so a refused connection is only a reason to try again.
  const page = port && (await until(() => listPages().catch(() => undefined)));
  if (!page) throw new Error(`Chrome at ${chrome} did not open a page to drive`);

  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Chrome did not accept a connection in time')), COMMAND_LIMIT_MS);
    socket.onopen = () => {
      clearTimeout(timer);
      resolve();
    };
    socket.onerror = () => {
      clearTimeout(timer);
      reject(new Error('could not connect to Chrome'));
    };
  });
  let next = 0;
  const waiting = new Map();
  const errors = [];
  const workers = new Set();
  let closed;
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      if (closed) return reject(closed);
      const id = ++next;
      const timer = setTimeout(() => {
        waiting.delete(id);
        reject(new Error(`${method} had no answer within ${COMMAND_LIMIT_MS / 1000} s`));
      }, COMMAND_LIMIT_MS);
      const done = (settle) => (value) => {
        clearTimeout(timer);
        settle(value);
      };
      waiting.set(id, { resolve: done(resolve), reject: done(reject), method });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  socket.onclose = () => {
    closed = new Error('the connection to Chrome closed');
    for (const pending of waiting.values()) pending.reject(closed);
    waiting.clear();
  };

  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    const pending = waiting.get(message.id);
    if (pending) {
      waiting.delete(message.id);
      if (message.error) pending.reject(new Error(`${pending.method}: ${message.error.message}`));
      else pending.resolve(message.result);
      return;
    }
    const { method, params } = message;
    if (method === 'Target.attachedToTarget' && params.targetInfo.type === 'worker') {
      workers.add(params.sessionId);
      send('Runtime.enable', {}, params.sessionId).catch(() => {});
    } else if (method === 'Target.detachedFromTarget') workers.delete(params.sessionId);
    else if (method === 'Runtime.exceptionThrown') {
      errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
    } else if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
      errors.push(params.args.map((arg) => arg.value ?? arg.description).join(' '));
    } else if (method === 'Log.entryAdded' && params.entry.level === 'error') {
      errors.push(`${params.entry.text} ${params.entry.url ?? ''}`);
    }
  };

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Log.enable');
  await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
  await send('Emulation.setDeviceMetricsOverride', { width: 900, height: 900, deviceScaleFactor: 1, mobile: false });

  const evaluate = async (expression, sessionId) => {
    const { result, exceptionDetails } = await send(
      'Runtime.evaluate',
      { expression, returnByValue: true, awaitPromise: true },
      sessionId,
    );
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  const key = async (name, keyCode, modifiers = 0) => {
    const code = name === ' ' ? 'Space' : name;
    for (const type of ['keyDown', 'keyUp']) {
      await send('Input.dispatchKeyEvent', { type, key: name, code, windowsVirtualKeyCode: keyCode, modifiers });
    }
  };
  /** Types one character at a time, as a reader would. */
  const type = async (text) => {
    for (const character of text) {
      await send('Input.insertText', { text: character });
      await sleep(60);
    }
  };
  /** The JavaScript heap of each worker, in bytes; the page's own memory figures leave workers out. */
  const workerHeaps = async () => {
    const heaps = [];
    for (const session of workers) {
      await send('HeapProfiler.collectGarbage', {}, session).catch(() => {});
      heaps.push((await send('Runtime.getHeapUsage', {}, session)).usedSize);
    }
    return heaps;
  };

  return { send, evaluate, key, type, errors, workerHeaps };
}

/** Loads the demo and waits until every editor's TypeScript is ready. Returns how long that took. */
export async function loadDemo(browser, url) {
  const started = Date.now();
  await browser.send('Page.navigate', { url });
  const status = await until(async () => {
    const text = await browser.evaluate("document.querySelector('#status')?.textContent").catch(() => '');
    return text && text !== 'Starting TypeScript…' ? text : undefined;
  }, 60_000);
  if (status !== 'TypeScript is ready.') throw new Error(`the demo did not become ready: ${status ?? 'no answer'}`);
  return Date.now() - started;
}
