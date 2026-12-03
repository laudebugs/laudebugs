import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { EditorState } from '@codemirror/state';
import ts from 'typescript';
import { afterEach, describe, expect, it } from 'vitest';
import type { TypeClient } from '../src/client.js';
import { answered, sourceSync } from '../src/extensions.js';
import { collectLibs, connect, createTypeService, serve, type TypeService } from '../src/index.js';

const libDir = dirname(createRequire(import.meta.url).resolve('typescript'));
const read = (name: string) => (existsSync(join(libDir, name)) ? readFileSync(join(libDir, name), 'utf8') : undefined);
const libs = collectLibs(['es2022'], read);
const service = createTypeService({ ts, libs });

const queries = (source: string) => {
  service.update(source);
  return service.queries();
};
const texts = (source: string) => queries(source).map((query) => query.text);

describe('the service', () => {
  it('answers a comment with the type above its caret, placed at the end of the comment', () => {
    const source = 'const total = 1;\n//    ^?\nconst other = total;';
    expect(queries(source)).toEqual([{ at: source.indexOf('^?') + 2, text: 'const total: 1' }]);
  });

  it('takes the caret column from an indented comment', () => {
    expect(texts("function f() {\n  const name = 'a';\n  //    ^?\n}")).toEqual(['const name: "a"']);
  });

  it('answers every comment, with or without carriage returns', () => {
    expect(texts('const a = 1;\n//    ^?\nconst b = 2;\n//    ^?')).toEqual(['const a: 1', 'const b: 2']);
    const windows = 'const a = 1;\r\n//    ^?\r\n';
    expect(queries(windows)).toEqual([{ at: windows.lastIndexOf('\r'), text: 'const a: 1' }]);
  });

  it.each([
    ['on the first line', '//    ^?\nconst a = 1;'],
    ['past the end of the line above', 'a;\n//        ^?'],
    ['under an empty line', '\n//^?'],
    ['at nothing', 'const a = 1;   \n//          ^?'],
    ['inside a string', "const a = 1;\nconst s = '\\\n//    ^?';"],
    ['inside a template', 'const a = 1;\nconst s = `\n//    ^?\n`;'],
    ['inside a block comment', 'const a = 1;\n/*\n//    ^?\n*/'],
    ['after code on its line', 'const a = 1;\nconst b = 2; // ^?'],
  ])('ignores a query %s', (_, source) => {
    expect(texts(source)).toEqual([]);
  });

  it('stays quick with long runs of spaces and of comments', () => {
    const started = Date.now();
    expect(texts(`const s = '${' '.repeat(50_000)}' as const;\n//    ^?`)).toHaveLength(1);
    expect(texts(`const a = 1;\n${'//    ^?\n'.repeat(20_000)}`)).toEqual(['const a: 1']);
    expect(texts(`const a = 1;\n//    ^?\n${'\n//    ^?\n'.repeat(8000)}`)).toEqual(['const a: 1']);
    // Seconds before; a bound this loose only fails if either grows quadratically again.
    expect(Date.now() - started).toBeLessThan(5000);
  });

  it('keeps a long type to one line and cuts it off', () => {
    const fields = Array.from({ length: 60 }, (_, i) => `field${i}: number`).join('; ');
    const [answer] = texts(`const big = null! as { ${fields} };\n//    ^?`);
    expect(answer).not.toContain('\n');
    expect(answer).toHaveLength(200);
    expect(answer?.endsWith('…')).toBe(true);
  });
});

const channels: MessageChannel[] = [];
afterEach(() => {
  for (const channel of channels.splice(0)) {
    channel.port1.close();
    channel.port2.close();
  }
});
const connected = (create: () => TypeService) => {
  const channel = new MessageChannel();
  channels.push(channel);
  serve(channel.port2, create);
  return connect(channel.port1);
};

describe('across the worker', () => {
  it('answers through the client, about the newest source', async () => {
    const client = connected(() => createTypeService({ ts, libs }));
    client.update('const a = 1;\n//    ^?');
    const asked = client.queries();
    client.update('const a = 2;\n//    ^?');
    await expect(asked).resolves.toMatchObject([{ text: 'const a: 2' }]);
    client.dispose();
  });

  it('answers queries before a waiting error check', async () => {
    const calls: string[] = [];
    const client = connected(() => ({
      update() {},
      diagnostics() {
        calls.push('diagnostics');
        return [];
      },
      completions: () => ({ from: 0, to: 0, items: [] }),
      hover: () => null,
      queries() {
        calls.push('queries');
        return [];
      },
      dispose() {},
    }));
    await client.ready;
    calls.length = 0;
    await Promise.all([client.diagnostics(), client.queries()]);
    expect(calls).toEqual(['queries', 'diagnostics']);
    client.dispose();
  });

  it('says so when a service cannot answer them', async () => {
    const client = connected(() => ({
      update() {},
      diagnostics: () => [],
      completions: () => ({ from: 0, to: 0, items: [] }),
      hover: () => null,
      dispose() {},
    }));
    await expect(client.queries()).rejects.toThrow('does not answer queries');
    client.dispose();
  });
});

describe('the editor', () => {
  const client = (found: () => void) => {
    let asked = 0;
    const made: TypeClient = {
      ready: Promise.resolve(),
      update() {},
      diagnostics: async () => [],
      completions: async () => ({ from: 0, to: 0, items: [] }),
      hover: async () => null,
      async queries() {
        asked++;
        found();
        return [{ at: 999, text: 'x' }];
      },
      dispose() {},
    };
    return { made, asked: () => asked };
  };

  it('asks nothing where there is no query', async () => {
    const { made, asked } = client(() => {});
    const view = { state: EditorState.create({ doc: 'const a = 1;' }) };
    expect((await answered(made, sourceSync(made), view))?.size).toBe(0);
    expect(asked()).toBe(0);
  });

  it('keeps answers within the document, and drops those about text that has changed', async () => {
    const view = { state: EditorState.create({ doc: '^?' }) };
    const still = client(() => {});
    const shown = await answered(still.made, sourceSync(still.made), view);
    expect(shown?.iter().from).toBe(2);
    const moved = client(() => {
      view.state = EditorState.create({ doc: 'changed ^?' });
    });
    expect(await answered(moved.made, sourceSync(moved.made), view)).toBeUndefined();
  });
});
