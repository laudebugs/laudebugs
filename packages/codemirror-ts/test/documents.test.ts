import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { collectLibs, connect, createTypeService, type Port, serve, type TypeService } from '../src/index.js';
import { type FromWorker, PROTOCOL, type ToWorker } from '../src/protocol.js';

const libDir = dirname(createRequire(import.meta.url).resolve('typescript'));
const read = (name: string) => (existsSync(join(libDir, name)) ? readFileSync(join(libDir, name), 'utf8') : undefined);
const libs = collectLibs(['es2022'], read);

const channels: MessageChannel[] = [];
afterEach(() => {
  for (const channel of channels.splice(0)) {
    channel.port1.close();
    channel.port2.close();
  }
});

// Long enough for a message to cross and back, the slow first one included.
const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

/** A worker spoken to in raw messages, whose waiting jobs run only when told to. */
function raw(create: () => TypeService | Promise<TypeService>) {
  const channel = new MessageChannel();
  channels.push(channel);
  const jobs: (() => void)[] = [];
  const heard: FromWorker[] = [];
  channel.port1.onmessage = ({ data }) => heard.push(data);
  serve(channel.port2, create, { defer: (job) => void jobs.push(job) });
  const say = (...messages: ToWorker[]) => {
    for (const message of messages) channel.port1.postMessage(message);
  };
  return {
    heard,
    say,
    post: (message: unknown) => channel.port1.postMessage(message),
    /** Runs jobs until none are left, or until `limit` have run. */
    async run(limit = 100) {
      await settle();
      for (let i = 0; i < limit && jobs.length > 0; i++) {
        jobs.shift()?.();
        await settle();
      }
    },
  };
}

/** Services that note, in one shared list, what each is asked. */
function recorded() {
  const calls: string[] = [];
  let made = 0;
  const create = (): TypeService => {
    const name = made++;
    return {
      update: (source) => void calls.push(`${name} update ${source}`),
      diagnostics() {
        calls.push(`${name} diagnostics`);
        return [];
      },
      completions(position) {
        calls.push(`${name} completions`);
        return { from: position, to: position, items: [] };
      },
      hover() {
        calls.push(`${name} hover`);
        return null;
      },
      dispose: () => void calls.push(`${name} dispose`),
    };
  };
  return { calls, create, made: () => made };
}

const ask = (doc: number, id: number, question: 'diagnostics' | 'completions' | 'hover' = 'completions'): ToWorker => ({
  type: 'ask',
  doc,
  id,
  question,
  position: 0,
});
const asked = (calls: string[]) => calls.filter((call) => !call.includes('update'));

describe('several documents', () => {
  it('makes a service for each, says ready before opened, and warms only the first', async () => {
    const { calls, create, made } = recorded();
    const worker = raw(create);
    worker.say({ type: 'open', doc: 1 }, { type: 'open', doc: 1 });
    await vi.waitFor(() => expect(worker.heard).toHaveLength(2));
    expect(made()).toBe(2);
    expect(worker.heard).toEqual([
      { type: 'ready', protocol: PROTOCOL },
      { type: 'opened', doc: 1 },
    ]);
    // Not even an empty source: one is passed on only once the page sends it.
    expect(calls.filter((call) => call.startsWith('1 '))).toEqual([]);
  });

  it('takes documents in turn', async () => {
    const { calls, create } = recorded();
    const worker = raw(create);
    worker.say({ type: 'open', doc: 1 });
    await worker.run();
    calls.length = 0;
    worker.say(ask(0, 1), ask(0, 2), ask(0, 3), ask(1, 4), ask(1, 5));
    await worker.run();
    expect(asked(calls)).toEqual(['0 completions', '1 completions', '0 completions', '1 completions', '0 completions']);
  });

  it("gets to another document's error check however many questions keep coming", async () => {
    const { calls, create } = recorded();
    const worker = raw(create);
    worker.say({ type: 'open', doc: 1 });
    await worker.run();
    calls.length = 0;
    worker.say(...Array.from({ length: 20 }, (_, i) => ask(0, i + 1)), ask(1, 100, 'diagnostics'));
    await worker.run();
    expect(asked(calls).indexOf('1 diagnostics')).toBe(4);
  });

  it("answers a question as superseded once its document has changed, and leaves others'", async () => {
    const { calls, create } = recorded();
    const worker = raw(create);
    worker.say({ type: 'open', doc: 1 });
    await worker.run();
    calls.length = 0;
    worker.say(
      ask(0, 1),
      ask(0, 2, 'diagnostics'),
      ask(1, 3, 'hover'),
      { type: 'update', doc: 0, source: 'changed' },
      ask(0, 4),
    );
    await worker.run();
    expect(worker.heard).toContainEqual({ type: 'answer', id: 1, superseded: true });
    expect(asked(calls).sort()).toEqual(['0 completions', '0 diagnostics', '1 hover']);
  });

  it('keeps a question when an update changes nothing', async () => {
    const { create } = recorded();
    const worker = raw(create);
    await worker.run();
    worker.say({ type: 'update', doc: 0, source: 'a' }, ask(0, 1), { type: 'update', doc: 0, source: 'a' });
    await worker.run();
    expect(worker.heard.at(-1)).toMatchObject({ type: 'answer', id: 1, result: { from: 0 } });
  });

  it('rejects what waits on a closed document and releases its service', async () => {
    const { calls, create } = recorded();
    const worker = raw(create);
    worker.say({ type: 'open', doc: 1 });
    await worker.run();
    worker.say(ask(1, 1), ask(1, 2, 'diagnostics'), { type: 'close', doc: 1 }, ask(1, 3));
    await worker.run();
    expect(worker.heard.filter((message) => message.type === 'error')).toEqual([
      { type: 'error', id: 1, error: 'the document was closed' },
      { type: 'error', id: 2, error: 'the document was closed' },
      { type: 'error', id: 3, error: 'no document 1 is open' },
    ]);
    expect(calls).toContain('1 dispose');
  });

  it('releases a service made for a document closed meanwhile', async () => {
    const { calls, create } = recorded();
    let finish!: () => void;
    let first = true;
    const worker = raw(() => {
      if (first) {
        first = false;
        return create();
      }
      return new Promise((resolve) => (finish = () => resolve(create())));
    });
    worker.say({ type: 'open', doc: 1 });
    await worker.run();
    worker.say({ type: 'close', doc: 1 });
    await settle();
    finish();
    await worker.run();
    expect(calls).toContain('1 dispose');
    expect(worker.heard.map((message) => message.type)).toEqual(['ready']);
  });

  it('fails only the document whose service cannot be made', async () => {
    const { create } = recorded();
    let count = 0;
    const worker = raw(() => {
      if (count++ === 1) throw new Error('no room');
      return create();
    });
    worker.say({ type: 'open', doc: 1 }, ask(1, 1), ask(0, 2));
    await worker.run();
    expect(worker.heard).toContainEqual({ type: 'failed', doc: 1, error: 'no room' });
    expect(worker.heard).toContainEqual({ type: 'error', id: 1, error: 'no room' });
    expect(worker.heard).toContainEqual(expect.objectContaining({ type: 'answer', id: 2 }));
    worker.say(ask(1, 3));
    await worker.run();
    expect(worker.heard.at(-1)).toEqual({ type: 'error', id: 3, error: 'no room' });
  });

  it('rejects a question it does not know, and one from a page that names no document', async () => {
    const worker = raw(recorded().create);
    await worker.run();
    worker.post({ type: 'ask', doc: 0, id: 1, question: 'rename', position: 0 });
    worker.post({ type: 'ask', id: 2, question: 'hover', position: 0 });
    await worker.run();
    expect(worker.heard).toContainEqual({
      type: 'error',
      id: 1,
      error: 'the worker does not know the question "rename"',
    });
    expect(worker.heard).toContainEqual({
      type: 'error',
      id: 2,
      error: 'the page is older than its worker; reload it',
    });
  });
});

describe('the client', () => {
  const scripted = () => {
    const sent: ToWorker[] = [];
    const port: Port = { postMessage: (message) => void sent.push(message as ToWorker), onmessage: null };
    const hear = (message: unknown) => port.onmessage?.({ data: message });
    return { sent, port, hear };
  };

  it.each([[{ type: 'ready' }], [{ type: 'ready', protocol: PROTOCOL + 1 }]])(
    'refuses a worker of another protocol: %j',
    async (message) => {
      const { port, hear } = scripted();
      const client = connect(port);
      hear(message);
      await expect(client.ready).rejects.toThrow('reload the page');
    },
  );

  it('makes nothing of a superseded question', async () => {
    const { port, hear } = scripted();
    const client = connect(port);
    hear({ type: 'ready', protocol: PROTOCOL });
    const completion = client.completions(5);
    const hover = client.hover(1);
    hear({ type: 'answer', id: 1, superseded: true });
    hear({ type: 'answer', id: 2, superseded: true });
    await expect(completion).resolves.toEqual({ from: 5, to: 5, items: [] });
    await expect(hover).resolves.toBeNull();
    client.dispose();
  });

  it("is not stopped by another document's failure", async () => {
    const { port, hear } = scripted();
    const client = connect(port);
    hear({ type: 'ready', protocol: PROTOCOL });
    hear({ type: 'failed', doc: 7, error: 'elsewhere' });
    const hover = client.hover(0);
    hear({ type: 'answer', id: 1, result: null });
    await expect(hover).resolves.toBeNull();
    client.dispose();
  });
});

describe('clients on one worker', () => {
  const connected = (create: () => TypeService | Promise<TypeService>) => {
    const channel = new MessageChannel();
    channels.push(channel);
    serve(channel.port2, create);
    return connect(channel.port1);
  };
  const real = () => {
    const registry = ts.createDocumentRegistry(true);
    return () => createTypeService({ ts, libs, registry });
  };

  it('each answer about their own source', async () => {
    const one = connected(real());
    const two = one.open();
    const three = two.open();
    one.update('const a: number = 1;');
    two.update("const b: number = 'two';");
    three.update('const c = 3;\nc.');
    await Promise.all([one.ready, two.ready, three.ready]);
    expect(await one.diagnostics()).toEqual([]);
    expect((await two.diagnostics()).map((item) => item.code)).toEqual([2322]);
    expect((await three.completions(15)).items.map((item) => item.label)).toContain('toFixed');
    expect((await two.hover(6))?.text).toBe('const b: number');
    one.dispose();
  });

  it('closes only the document of a disposed client', async () => {
    const { calls, create } = recorded();
    const one = connected(create);
    const two = one.open();
    const three = one.open();
    await Promise.all([two.ready, three.ready]);
    two.dispose();
    two.dispose();
    await expect(two.hover(0)).rejects.toThrow('disposed');
    await expect(three.hover(0)).resolves.toBeNull();
    await expect(one.hover(0)).resolves.toBeNull();
    await settle();
    expect(calls.filter((call) => call.endsWith('dispose'))).toEqual(['1 dispose']);
    one.dispose();
  });

  it('ends every client when the first is disposed', async () => {
    const { calls, create } = recorded();
    const one = connected(create);
    const two = one.open();
    await two.ready;
    const waiting = two.diagnostics();
    one.dispose();
    await expect(waiting).rejects.toThrow('disposed');
    await expect(two.hover(0)).rejects.toThrow('disposed');
    two.dispose();
    const late = one.open();
    await expect(late.ready).rejects.toThrow('disposed');
    await expect(late.diagnostics()).rejects.toThrow('disposed');
    await settle();
    expect(calls.filter((call) => call.endsWith('dispose')).sort()).toEqual(['0 dispose', '1 dispose']);
  });

  it('opens nothing from a client that was disposed', async () => {
    const { create, made } = recorded();
    const one = connected(create);
    const two = one.open();
    await two.ready;
    two.dispose();
    const late = two.open();
    await expect(late.ready).rejects.toThrow('disposed');
    await expect(late.open().hover(0)).rejects.toThrow('disposed');
    await settle();
    expect(made()).toBe(2);
    one.dispose();
  });

  it('keeps the others when one cannot be made', async () => {
    const { create } = recorded();
    let count = 0;
    const one = connected(() => {
      if (count++ === 1) throw new Error('no room');
      return create();
    });
    const two = one.open();
    const three = one.open();
    await expect(two.ready).rejects.toThrow('no room');
    await expect(two.hover(0)).rejects.toThrow('no room');
    await expect(three.ready).resolves.toBeUndefined();
    await expect(one.hover(0)).resolves.toBeNull();
    one.dispose();
  });

  it('opened from a worker that failed are failed too', async () => {
    const one = connected(() => Promise.reject(new Error('no libraries')));
    const early = one.open();
    await expect(early.ready).rejects.toThrow('no libraries');
    await expect(one.open().ready).rejects.toThrow('no libraries');
    one.dispose();
  });

  it('give up on their own if never opened', async () => {
    const port: Port = { postMessage() {}, onmessage: null };
    const one = connect(port, { readyTimeoutMs: 30 });
    port.onmessage?.({ data: { type: 'ready', protocol: PROTOCOL } });
    await expect(one.open().ready).rejects.toThrow('not ready within 30 ms');
    await expect(one.ready).resolves.toBeUndefined();
    one.dispose();
  });
});

describe('services that share a registry', () => {
  const shared = (registry: ts.DocumentRegistry, source: string, globals?: string) => {
    const service = createTypeService({ ts, libs, globals, registry });
    service.update(source);
    return service;
  };

  it('each sees its own source and globals, under the same file name', () => {
    const registry = ts.createDocumentRegistry(true);
    const good = shared(registry, 'const a: number = HOST;', 'declare const HOST: number;');
    const bad = shared(registry, 'const a: number = HOST;', 'declare const HOST: string;');
    expect(good.diagnostics()).toEqual([]);
    expect(bad.diagnostics().map((item) => item.code)).toEqual([2322]);
    good.update('const b: string = 1;');
    bad.update('const c = 1;');
    expect(good.diagnostics().map((item) => item.code)).toEqual([2322]);
    expect(bad.diagnostics()).toEqual([]);
    expect(good.hover(6)?.text).toBe('const b: string');
  });

  it('keep their folders out of messages', () => {
    const service = shared(ts.createDocumentRegistry(true), "import nothing from './main';\nexport {};");
    const [found] = service.diagnostics();
    expect(found?.message).toContain('"/main"');
    expect(found?.message).not.toContain('~document');
  });

  it('parse each library once between them', () => {
    const registry = ts.createDocumentRegistry(true);
    // The parsed files the registry hands out for one library.
    const handedOut = new Set<ts.SourceFile>();
    const acquire = registry.acquireDocumentWithKey.bind(registry);
    registry.acquireDocumentWithKey = (...args: Parameters<typeof acquire>) => {
      const file = acquire(...args);
      if (file.fileName.endsWith('lib.es5.d.ts')) handedOut.add(file);
      return file;
    };
    const services = ['const a = 1;', 'const b = 2;'].map((source) => shared(registry, source));
    for (const service of services) service.diagnostics();
    expect(handedOut.size).toBe(1);
    for (const service of services) service.dispose();
  });

  it('with different libraries under one name each see their own', () => {
    const registry = ts.createDocumentRegistry(true);
    const withHost = (type: string) => {
      const service = createTypeService({
        ts,
        libs: new Map([...libs, ['host.d.ts', `declare const HOST: ${type};`]]),
        registry,
      });
      service.update('const a: number = HOST;');
      return service;
    };
    expect(withHost('number').diagnostics()).toEqual([]);
    expect(
      withHost('string')
        .diagnostics()
        .map((item) => item.code),
    ).toEqual([2322]);
  });
});
