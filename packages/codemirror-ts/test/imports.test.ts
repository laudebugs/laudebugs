import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { CompletionContext, type CompletionResult } from '@codemirror/autocomplete';
import { EditorSelection, EditorState, type TransactionSpec } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import type { TypeClient } from '../src/client.js';
import { awaited, completionSource, importing, sourceSync } from '../src/extensions.js';
import { collectLibs, connect, createTypeProject, type Details, serve } from '../src/index.js';

const libDir = dirname(createRequire(import.meta.url).resolve('typescript'));
const read = (name: string) => (existsSync(join(libDir, name)) ? readFileSync(join(libDir, name), 'utf8') : undefined);
const libs = collectLibs(['es2022'], read);

const apply = (source: string, edits: { from: number; to: number; insert: string }[] = []) =>
  EditorState.create({ doc: source }).update({ changes: edits }).state.doc.toString();

describe.each([
  ['alone', undefined],
  ['sharing a registry', ts.createDocumentRegistry(true)],
])('suggestions from other files, %s', (_, registry) => {
  const files = createTypeProject({ ts, libs, registry });
  files.file('prices.ts').update('export const price = 1;\nexport const pricing = 2;');
  files.file('other.ts').update("export const price = 'one';");
  const main = files.file('main.ts');
  const offered = (source: string, autoImport = true) => {
    main.update(source);
    return main.completions(source.length, { autoImport }).items.filter((item) => item.label.startsWith('pric'));
  };
  const imported = (source: string, label: string, from: string) => {
    const item = offered(source).find((entry) => entry.label === label && entry.source === from);
    if (!item) throw new Error(`${label} from ${from} is not offered`);
    return apply(source, main.details(source.length, item)?.edits);
  };

  it('are offered only when asked for, each with its module', () => {
    expect(offered('pri', false)).toEqual([]);
    main.update('pri');
    expect(main.completions(3).items.some((item) => item.source !== undefined)).toBe(false);
    expect(
      offered('pri')
        .map((item) => `${item.label} ${item.source}`)
        .sort(),
    ).toEqual(['price ./other', 'price ./prices', 'pricing ./prices']);
  });

  it('come with the import of the module chosen', () => {
    expect(imported('pri', 'price', './prices')).toBe('import { price } from "./prices";\n\npri');
    expect(imported('pri', 'price', './other')).toBe('import { price } from "./other";\n\npri');
  });

  it('join an import already there, and import nothing twice', () => {
    const source = "import { pricing } from './prices';\npri";
    expect(imported(source, 'price', './prices')).toBe("import { price, pricing } from './prices';\npri");
    expect(offered(source).filter((item) => item.label === 'pricing')).toEqual([
      expect.not.objectContaining({ source: expect.anything() }),
    ]);
  });

  it('give no edits for a name of the file itself', () => {
    main.update('const priced = 1;\npri');
    expect(main.details(21, { label: 'priced' })).not.toHaveProperty('edits');
  });
});

it('answers through the worker', async () => {
  const channel = new MessageChannel();
  const registry = ts.createDocumentRegistry(true);
  serve(channel.port2, () => createTypeProject({ ts, libs, registry }).file('main.ts'), {
    createProject: () => createTypeProject({ ts, libs, registry }),
  });
  const client = connect(channel.port1);
  const prices = client.open({ group: 'post', name: 'prices.ts' });
  const main = client.open({ group: 'post', name: 'main.ts' });
  prices.update('export const price = 1;');
  main.update('pri');
  await Promise.all([prices.ready, main.ready]);
  const plain = await main.completions(3);
  expect(plain.items.some((item) => item.label === 'price')).toBe(false);
  const found = await main.completions(3, { autoImport: true });
  const item = found.items.find((entry) => entry.label === 'price');
  expect((await main.details(3, item as never))?.edits).toHaveLength(1);
  client.dispose();
  channel.port1.close();
  channel.port2.close();
});

describe('accepting one in the editor', () => {
  const edit = { from: 0, to: 0, insert: 'import { price } from "./prices";\n' };
  const details: Details = { signature: '', documentation: '', tags: [], edits: [edit] };
  const entry = { label: 'price', source: './prices' };

  const editor = (doc: string, meanwhile?: TransactionSpec, found: Details | null = details) => {
    const view = {
      state: EditorState.create({
        doc,
        selection: { anchor: doc.length },
        extensions: [awaited, EditorState.allowMultipleSelections.of(true)],
      }),
      dispatch(...specs: TransactionSpec[]) {
        view.state = view.state.update(...specs).state;
      },
    };
    const client: TypeClient = {
      ready: Promise.resolve(),
      update() {},
      diagnostics: async () => [],
      completions: async () => ({ from: 0, to: 0, items: [] }),
      hover: async () => null,
      async details() {
        if (meanwhile) view.dispatch(meanwhile);
        return found;
      },
      dispose() {},
    };
    // The word before the cursor, wherever the test has put it.
    const accept = () => {
      const to = view.state.selection.main.head;
      return importing(client, sourceSync(client), view, { label: 'price' }, entry, to - 3, to);
    };
    return { view, accept, held: () => view.state.field(awaited).size };
  };
  const after = async (doc: string, meanwhile?: TransactionSpec, found?: Details | null) => {
    const { view, accept, held } = editor(doc, meanwhile, found);
    await accept();
    expect(held()).toBe(0);
    const { head } = view.state.selection.main;
    return `${view.state.sliceDoc(0, head)}|${view.state.sliceDoc(head)}`;
  };

  it('puts in the name and its import together', async () => {
    expect(await after('pri')).toBe('import { price } from "./prices";\nprice|');
    expect(await after('x;\npri')).toBe('import { price } from "./prices";\nx;\nprice|');
  });

  it('puts in only the name where the text has changed', async () => {
    const typed = { changes: { from: 3, insert: 'c' }, selection: { anchor: 4 } };
    expect(await after('pri', typed)).toBe('price|');
    expect(await after('pri', { changes: { from: 3, insert: '();' }, selection: { anchor: 6 } })).toBe('price();|');
    expect(await after('x\npri', { changes: { from: 0, to: 1, insert: 'longer' }, selection: { anchor: 0 } })).toBe(
      '|longer\nprice',
    );
  });

  it('puts in nothing where the word is no longer being typed', async () => {
    expect(await after('pri', { changes: { from: 0, to: 3 }, selection: { anchor: 0 } })).toBe('|');
    expect(await after('pri', { changes: { from: 0, to: 3, insert: 'other' }, selection: { anchor: 5 } })).toBe(
      'other|',
    );
    expect(await after('pri', { changes: { from: 3, insert: 'vate' }, selection: { anchor: 7 } })).toBe('private|');
  });

  it('puts in the name alone where there is nothing to import', async () => {
    expect(await after('pri', undefined, null)).toBe('price|');
  });

  it('completes every cursor, and imports once', async () => {
    const { view, accept } = editor('pri\npri');
    view.dispatch({
      selection: EditorSelection.create([EditorSelection.cursor(3), EditorSelection.cursor(7)], 1),
    });
    await accept();
    expect(view.state.doc.toString()).toBe('import { price } from "./prices";\nprice\nprice');
    expect(view.state.selection.ranges.map((range) => view.state.sliceDoc(0, range.head).split('\n').length)).toEqual([
      2, 3,
    ]);
    expect(
      view.state.selection.ranges.every((range) => view.state.sliceDoc(range.head - 5, range.head) === 'price'),
    ).toBe(true);
  });

  it('puts the import before a word at the very start', async () => {
    const { view, accept } = editor('pri;\nx');
    view.dispatch({ selection: { anchor: 3 } });
    await accept();
    expect(view.state.doc.toString()).toBe('import { price } from "./prices";\nprice;\nx');
    expect(view.state.sliceDoc(view.state.selection.main.head)).toBe(';\nx');
  });

  it('leaves a cursor that went elsewhere', async () => {
    expect(await after('x\npri', { selection: { anchor: 0 } })).toBe('|import { price } from "./prices";\nx\nprice');
  });

  it('shows no module beside a suggestion that only mends a type import', async () => {
    const client: TypeClient = {
      ready: Promise.resolve(),
      update() {},
      diagnostics: async () => [],
      completions: async () => ({
        from: 0,
        to: 1,
        items: [{ label: 'Money', kind: 'class', sortText: '11', source: 'TypeOnlyAlias/' }],
      }),
      details: async () => null,
      hover: async () => null,
      dispose() {},
    };
    const view = { state: EditorState.create({ doc: 'M' }) } as EditorView;
    const context = new CompletionContext(view.state, 1, true, view);
    const found = (await completionSource(client, sourceSync(client), { autoImport: true })(
      context,
    )) as CompletionResult;
    expect(found.options[0]).toMatchObject({ apply: expect.any(Function) });
    expect(found.options[0]).not.toHaveProperty('detail');
  });

  it('is offered by the source with its module, and asks for exports only when switched on', async () => {
    const asked: unknown[] = [];
    const client: TypeClient = {
      ready: Promise.resolve(),
      update() {},
      diagnostics: async () => [],
      completions: async (_, options) => {
        asked.push(options);
        return { from: 0, to: 3, items: [{ label: 'price', kind: 'const', sortText: '16', source: './prices' }] };
      },
      details: async () => null,
      hover: async () => null,
      dispose() {},
    };
    const view = { state: EditorState.create({ doc: 'pri' }) } as EditorView;
    const context = new CompletionContext(view.state, 3, true, view);
    const on = (await completionSource(client, sourceSync(client), { autoImport: true })(context)) as CompletionResult;
    expect(on.options[0]).toMatchObject({ detail: './prices', apply: expect.any(Function) });
    const off = (await completionSource(client, sourceSync(client))(context)) as CompletionResult;
    expect(off.options[0]).not.toHaveProperty('apply');
    expect(asked).toEqual([{ autoImport: true }, undefined]);
  });
});
