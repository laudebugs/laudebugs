import { CompletionContext, type CompletionResult } from '@codemirror/autocomplete';
import { EditorState } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import type { TypeClient } from '../src/client.js';
import { claim, completionSource, hoverSource, lintSource, sourceSync } from '../src/extensions.js';

/** A client that records what is sent and answers when told to. */
function fake(answers: Partial<TypeClient> = {}) {
  const sent: string[] = [];
  const asked: string[] = [];
  const client: TypeClient = {
    ready: Promise.resolve(),
    update: (source) => void sent.push(source),
    async diagnostics() {
      asked.push('diagnostics');
      return [{ from: 0, to: 99, severity: 'error', message: 'wrong', code: 1 }];
    },
    async completions(position) {
      asked.push('completions');
      return { from: position, to: position, items: [{ label: 'toFixed', kind: 'method', sortText: '11' }] };
    },
    async hover() {
      asked.push('hover');
      return { from: 0, to: 1, text: 'const a: 1', documentation: '' };
    },
    open: () => fake().client,
    dispose() {},
    ...answers,
  };
  return { client, sent, asked };
}

const context = (doc: string, explicit = false, pos = doc.length) =>
  new CompletionContext(EditorState.create({ doc }), pos, explicit);

const complete = async (doc: string, answers?: Partial<TypeClient>, explicit = false) => {
  const { client, asked } = fake(answers);
  const result = (await completionSource(
    client,
    sourceSync(client),
  )(context(doc, explicit))) as CompletionResult | null;
  return { result, asked };
};

describe('completions', () => {
  it('sends the source, then offers what the worker answers, with its kind and order', async () => {
    const { client, sent } = fake();
    const result = await completionSource(client, sourceSync(client))(context('n.'));
    expect(sent).toEqual(['n.']);
    expect(result).toMatchObject({ from: 2, options: [{ label: 'toFixed', type: 'method', sortText: '11' }] });
  });

  it.each(['n.', 'con', "o['", 'this.#'])('asks after %j', async (doc) => {
    expect((await complete(doc)).asked).toEqual(['completions']);
  });

  it.each(['', 'const a = ', 'f(', 'a; ', 'total /', '// '])('does not ask after %j unless asked to', async (doc) => {
    expect((await complete(doc)).asked).toEqual([]);
    expect((await complete(doc, undefined, true)).asked).toEqual(['completions']);
  });

  it('lets further letters of a word filter the list, but not a dot', async () => {
    const validFor = (await complete('n.')).result?.validFor as RegExp;
    expect(validFor.test('toFi')).toBe(true);
    expect(validFor.test('toFixed.')).toBe(false);
  });

  it('inside a string replaces to its end, and filters on any of its text', async () => {
    const { result } = await complete("const a = 'fo", {
      completions: async () => ({ from: 11, to: 15, items: [{ label: 'foo-bar', kind: 'string', sortText: '1' }] }),
    });
    expect(result).toMatchObject({ from: 11, to: 15 });
    const validFor = result?.validFor as RegExp;
    expect(validFor.test('foo-b a')).toBe(true);
    expect(validFor.test("foo'")).toBe(false);
  });

  it('offers nothing when the worker fails or has nothing', async () => {
    expect((await complete('n.', { completions: () => Promise.reject(new Error('gone')) })).result).toBeNull();
    expect((await complete('n.', { completions: async () => ({ from: 2, to: 2, items: [] }) })).result).toBeNull();
  });
});

describe('errors and hover', () => {
  it('keeps underlines inside the text', async () => {
    const { client } = fake();
    const found = await lintSource(client, sourceSync(client))({ state: EditorState.create({ doc: 'abc' }) });
    expect(found).toEqual([{ from: 0, to: 3, severity: 'error', message: 'wrong', source: 'TypeScript' }]);
  });

  it('drops answers about text that has changed since', async () => {
    const view = { state: EditorState.create({ doc: 'a' }) };
    const edit = () => {
      view.state = view.state.update({ changes: { from: 0, insert: 'x' } }).state;
    };
    const { client } = fake({
      async diagnostics() {
        edit();
        return [{ from: 0, to: 1, severity: 'error', message: 'old', code: 1 }];
      },
      async hover() {
        edit();
        return { from: 0, to: 1, text: 'old', documentation: '' };
      },
    });
    const sync = sourceSync(client);
    expect(await lintSource(client, sync)(view)).toEqual([]);
    expect(await hoverSource(client, sync)(view, 0)).toBeNull();
  });

  it('places the hover over the name', async () => {
    const { client } = fake();
    const tooltip = await hoverSource(client, sourceSync(client))({ state: EditorState.create({ doc: 'a' }) }, 0);
    expect(tooltip).toMatchObject({ pos: 0, end: 1, above: true });
  });
});

it('serves one editor at a time: another sharing the client gets nothing and sends nothing', async () => {
  const { client, sent, asked } = fake();
  const first = { state: EditorState.create({ doc: 'one.' }) };
  const second = { state: EditorState.create({ doc: 'two.' }) };
  const sync = sourceSync(client);
  const release = claim(client, first);
  expect(release).toBeTypeOf('function');
  expect(claim(client, second)).toBeUndefined();
  expect(await lintSource(client, sync)(second)).toEqual([]);
  expect(await hoverSource(client, sync)(second, 0)).toBeNull();
  const asking = new CompletionContext(second.state, 4, false, second as never);
  expect(await completionSource(client, sync)(asking)).toBeNull();
  expect([sent, asked]).toEqual([[], []]);
  release?.();
  expect(claim(client, second)).toBeTypeOf('function');
});

it('keeps refusing an editor it refused, until that editor claims the client itself', async () => {
  const { client } = fake();
  const [first, second, third] = ['one', 'two', 'three'].map((doc) => ({ state: EditorState.create({ doc }) }));
  const sync = sourceSync(client);
  const release = claim(client, first as object);
  claim(client, second as object);
  claim(client, third as object);
  release?.();
  expect(await lintSource(client, sync)(second as { state: EditorState })).toEqual([]);
  expect(await lintSource(client, sync)(third as { state: EditorState })).toEqual([]);
  expect(claim(client, second as object)).toBeTypeOf('function');
  expect(await lintSource(client, sync)(second as { state: EditorState })).toHaveLength(1);
});

it('sends its source again after the client has been given back and claimed anew', () => {
  const { client, sent } = fake();
  const sync = sourceSync(client);
  const state = EditorState.create({ doc: 'mine' });
  sync(state);
  sync.forget();
  sync(state);
  expect(sent).toEqual(['mine', 'mine']);
});

it('sends the source only when it changes', () => {
  const { client, sent } = fake();
  const sync = sourceSync(client);
  const state = EditorState.create({ doc: 'a' });
  sync(state);
  sync(state.update({ selection: { anchor: 1 } }).state);
  sync(state.update({ changes: { from: 1, insert: 'b' } }).state);
  expect(sent).toEqual(['a', 'ab']);
});
