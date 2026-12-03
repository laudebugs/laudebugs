import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import ts from 'typescript';
import { afterEach, describe, expect, it } from 'vitest';
import {
  collectLibs,
  connect,
  createTypeService,
  type Port,
  serve,
  type TypeClient,
  type TypeService,
} from '../src/index.js';

const libDir = dirname(createRequire(import.meta.url).resolve('typescript'));
const read = (name: string) => (existsSync(join(libDir, name)) ? readFileSync(join(libDir, name), 'utf8') : undefined);

const open: { channel: MessageChannel; client: TypeClient }[] = [];
afterEach(() => {
  for (const { channel, client } of open.splice(0)) {
    client.dispose();
    channel.port1.close();
    channel.port2.close();
  }
});

/** A service that records what is asked of it. */
function recording(overrides: Partial<TypeService> = {}) {
  const calls: string[] = [];
  let source = '';
  const service: TypeService = {
    update(text) {
      source = text;
      calls.push(`update ${JSON.stringify(text)}`);
    },
    diagnostics() {
      calls.push('diagnostics');
      return [{ from: 0, to: 0, severity: 'info', message: source, code: 0 }];
    },
    completions(position) {
      calls.push('completions');
      return { from: position, to: position, items: [] };
    },
    hover(position) {
      calls.push('hover');
      return { from: position, to: position, text: source, documentation: '' };
    },
    dispose() {
      calls.push('dispose');
    },
    ...overrides,
  };
  return { service, calls };
}

/** Runs the worker's waiting jobs only when told to, so that messages can be lined up first. */
function manual() {
  const jobs: (() => void)[] = [];
  const delivered = () => new Promise((resolve) => setTimeout(resolve, 20));
  return {
    defer: (job: () => void) => void jobs.push(job),
    async drain() {
      await delivered();
      while (jobs.length > 0) {
        jobs.shift()?.();
        await delivered();
      }
    },
  };
}

function start(create: () => TypeService | Promise<TypeService>, defer?: (job: () => void) => void) {
  const channel = new MessageChannel();
  serve(channel.port2, create, { defer });
  const client = connect(channel.port1);
  open.push({ channel, client });
  return client;
}

it('answers from a real service across a message channel', async () => {
  const client = start(() => createTypeService({ ts, libs: collectLibs(['es2022'], read) }));
  const source = "const total: number = 'x';\ntotal.";
  client.update(source);
  const [completions, hover] = await Promise.all([client.completions(source.length), client.hover(7)]);
  expect(completions.items.map((item) => item.label)).toContain('toFixed');
  expect(hover?.text).toBe('const total: number');
  expect((await client.diagnostics()).map((item) => item.code)).toContain(2322);
});

describe('the queue', () => {
  it('warms the service before it is ready, then gives it the newest source', async () => {
    const { service, calls } = recording();
    let finish!: (made: TypeService) => void;
    const client = start(() => new Promise<TypeService>((resolve) => (finish = resolve)));
    client.update('first');
    client.update('second');
    await new Promise((resolve) => setTimeout(resolve, 20));
    finish(service);
    await client.ready;
    expect(calls.slice(1, 3)).toEqual(['completions', 'diagnostics']);
    expect(calls.at(-1)).toBe('update "second"');
  });

  it('runs one error check for a burst, after the waiting completions and hovers', async () => {
    const { service, calls } = recording();
    const queue = manual();
    const client = start(() => service, queue.defer);
    await client.ready;
    calls.length = 0;
    const order: string[] = [];
    const checks = ['a', 'ab', 'abc'].map((source) => {
      client.update(source);
      return client.diagnostics().then((found) => {
        order.push('diagnostics');
        return found;
      });
    });
    const completion = client.completions(3).then(() => order.push('completions'));
    const hover = client.hover(1).then(() => order.push('hover'));
    await queue.drain();
    const answers = await Promise.all(checks);
    await Promise.all([completion, hover]);
    expect(calls.filter((call) => !call.startsWith('update'))).toEqual(['completions', 'hover', 'diagnostics']);
    expect(answers.map((found) => found[0]?.message)).toEqual(['abc', 'abc', 'abc']);
    expect(order.slice(0, 2)).toEqual(['completions', 'hover']);
  });

  it('gives each request its own answer', async () => {
    const queue = manual();
    const client = start(() => recording().service, queue.defer);
    await client.ready;
    const asked = [client.diagnostics(), client.completions(1), client.completions(2)] as const;
    await queue.drain();
    const [, first, second] = await Promise.all(asked);
    expect([first.from, second.from]).toEqual([1, 2]);
  });
});

describe('failures', () => {
  it('rejects the request the service threw on, and answers the next', async () => {
    let broken = true;
    const { service } = recording({
      hover() {
        if (broken) {
          broken = false;
          throw new Error('boom');
        }
        return null;
      },
    });
    const client = start(() => service);
    await expect(client.hover(0)).rejects.toThrow('boom');
    await expect(client.hover(0)).resolves.toBeNull();
  });

  it.each([
    [
      'throws',
      () => {
        throw new Error('no libraries');
      },
    ],
    ['rejects', () => Promise.reject(new Error('no libraries'))],
  ])('rejects with the reason when create %s, before and after', async (_, create) => {
    const client = start(create as () => Promise<TypeService>);
    const early = client.completions(0);
    await expect(client.ready).rejects.toThrow('no libraries');
    await expect(early).rejects.toThrow('no libraries');
    await expect(client.diagnostics()).rejects.toThrow('no libraries');
  });

  it('rejects when nothing reports ready in time', async () => {
    const silent: Port = { postMessage() {}, onmessage: null };
    const client = connect(silent, { readyTimeoutMs: 20 });
    await expect(client.completions(0)).rejects.toThrow('not ready within 20 ms');
    await expect(client.ready).rejects.toThrow('not ready');
  });

  it('rejects when the worker reports an error, as when its script cannot load', async () => {
    const port: Port = { postMessage() {}, onmessage: null, onerror: null };
    const client = connect(port);
    const asked = client.hover(0);
    port.onerror?.({ message: 'failed to load' });
    await expect(asked).rejects.toThrow('failed to load');
  });

  it('carries on after a stray error in a worker that is already ready', async () => {
    const channel = new MessageChannel();
    serve(channel.port2, () => recording().service);
    const port: Port = {
      postMessage: (message) => channel.port1.postMessage(message),
      onmessage: null,
      onerror: null,
    };
    channel.port1.onmessage = (event) => port.onmessage?.(event);
    const client = connect(port);
    open.push({ channel, client });
    await client.ready;
    port.onerror?.({ message: 'something unrelated threw' });
    await expect(client.hover(0)).resolves.toMatchObject({ from: 0 });
  });

  it('ignores messages that are not its own', async () => {
    const channel = new MessageChannel();
    serve(channel.port2, () => recording().service);
    const client = connect(channel.port1);
    open.push({ channel, client });
    await client.ready;
    for (const stray of [null, 'text', 7]) channel.port1.postMessage(stray);
    await expect(client.hover(0)).resolves.toMatchObject({ from: 0 });
  });

  it('releases the service on dispose even after the start timed out', async () => {
    const { service, calls } = recording();
    let finish!: (made: TypeService) => void;
    const channel = new MessageChannel();
    serve(channel.port2, () => new Promise<TypeService>((resolve) => (finish = resolve)));
    const client = connect(channel.port1, { readyTimeoutMs: 20 });
    open.push({ channel, client });
    await expect(client.ready).rejects.toThrow('not ready');
    finish(service);
    await new Promise((resolve) => setTimeout(resolve, 20));
    client.dispose();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls).toContain('dispose');
  });

  it('releases a service that fails while it is warmed up', async () => {
    const { service, calls } = recording({
      diagnostics() {
        throw new Error('warm-up failed');
      },
    });
    // The source is there before the service is: only then does a failing warm-up end the worker.
    const client = start(() => new Promise((resolve) => setTimeout(() => resolve(service), 20)));
    client.update('const a = 1;');
    await expect(client.ready).rejects.toThrow('warm-up failed');
    expect(calls).toContain('dispose');
  });

  it('ignores stray messages on the page side too', async () => {
    const channel = new MessageChannel();
    serve(channel.port2, () => recording().service);
    const client = connect(channel.port1);
    open.push({ channel, client });
    await client.ready;
    for (const stray of [null, 'text', 7]) channel.port2.postMessage(stray);
    await expect(client.hover(0)).resolves.toMatchObject({ from: 0 });
  });

  it('rejects what is pending on dispose, and releases the service', async () => {
    const { service, calls } = recording();
    const client = start(
      () => service,
      () => {},
    );
    await client.ready;
    const asked = [client.diagnostics(), client.completions(0)];
    client.dispose();
    for (const request of asked) await expect(request).rejects.toThrow('disposed');
    await expect(client.hover(0)).rejects.toThrow('disposed');
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls).toContain('dispose');
  });

  it('releases a service that is made after dispose', async () => {
    const { service, calls } = recording();
    let finish!: (made: TypeService) => void;
    const client = start(() => new Promise<TypeService>((resolve) => (finish = resolve)));
    client.dispose();
    await new Promise((resolve) => setTimeout(resolve, 20));
    finish(service);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls).toEqual(['dispose']);
  });
});
