// Timings and worker memory in headless Chrome, served from this machine:
// `pnpm --filter @laudebugs/codemirror-ts bench:browser`. Run by hand on one machine to compare; nothing asserts them.
import { loadDemo, openBrowser, serveDemo, sleep } from './chrome.mjs';

const RUNS = 5;
const middle = (values) => [...values].sort((a, b) => a - b)[values.length >> 1];
const ms = (value) => `${value.toFixed(0)} ms`;
const mb = (bytes) => `${(bytes / 1048576).toFixed(1)} MB`;

// Run in the page, against the first editor's client: a long source, then the questions a reader's typing would ask.
const questions = (lines) => `(async () => {
  const block = (i) => 'type Item' + i + ' = { id: number; tags: string[] };\\nconst items' + i + ': Item' + i + '[] = [];\\nexport const ids' + i + ' = items' + i + '.map((x) => x.id);\\n';
  const source = Array.from({ length: ${Math.round(lines / 3)} }, (_, i) => block(i)).join('') + 'ids0.';
  const time = async (run) => { const start = performance.now(); await run(); return performance.now() - start; };
  client.update(source);
  const first = await time(() => client.completions(source.length));
  // Typing, a character at a time and never undone, so that each update differs from the last by what was typed.
  let text = source;
  const half = source.indexOf('\\n', source.length >> 1) + 1;
  const type = (at) => { text = text.slice(0, at) + (at === half ? ';' : 'a') + text.slice(at); client.update(text); };
  const later = [];
  const during = [];
  const checks = [];
  for (let i = 0; i < 9; i++) {
    type(text.length);
    later.push(await time(() => client.completions(text.length)));
    type(text.length);
    const check = client.diagnostics();
    await new Promise((resolve) => setTimeout(resolve, 1));
    during.push(await time(() => client.completions(text.length)));
    await check;
    type(half);
    checks.push(await time(() => client.diagnostics()));
  }
  const middle = (v) => [...v].sort((a, b) => a - b)[v.length >> 1];
  return { first, later: middle(later), during: middle(during), check: middle(checks) };
})()`;

const demo = await serveDemo();
const browser = await openBrowser();
try {
  for (const editors of [1, 4]) {
    const ready = [];
    for (let run = 0; run < RUNS; run++) {
      await browser.send('Page.navigate', { url: 'about:blank' });
      const page = await loadDemo(browser, `${demo.url}/?editors=${editors}`);
      ready.push({ page, workers: await browser.evaluate('window.readyMs') });
    }
    await sleep(1500);
    const heaps = await browser.workerHeaps();
    const asked = [];
    for (const lines of [300, 2000]) {
      // A page of its own, so that one length does not warm the way for the other.
      await browser.send('Page.navigate', { url: 'about:blank' });
      await loadDemo(browser, `${demo.url}/?editors=${editors}`);
      const found = await browser.evaluate(questions(lines));
      asked.push(
        `${lines} lines: first completion ${ms(found.first)}, later ${ms(found.later)}, during an error check ${ms(found.during)}, a check after typing ${ms(found.check)}`,
      );
    }
    console.log(
      `${editors} editor(s), ${heaps.length} worker(s): workers ready ${ms(middle(ready.map((r) => r.workers)))}, page ready ${ms(middle(ready.map((r) => r.page)))} (medians of ${RUNS}) | worker heap ${mb(heaps.reduce((a, b) => a + b, 0))} in all\n  ${asked.join('\n  ')}`,
    );
  }
} finally {
  await browser.close();
  demo.stop();
}
