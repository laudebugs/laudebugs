import { CompletionContext, type CompletionResult } from '@codemirror/autocomplete';
import { EditorState } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TypeClient } from '../src/client.js';
import { completionSource, hoverSource, sourceSync, type TypescriptOptions } from '../src/extensions.js';

/** Enough of an element for the default drawing. */
class Fake {
  className = '';
  textContent = '';
  children: Fake[] = [];
  appendChild(child: Fake) {
    this.children.push(child);
    return child;
  }
}

const client: TypeClient = {
  ready: Promise.resolve(),
  update() {},
  diagnostics: async () => [],
  completions: async () => ({ from: 0, to: 1, items: [{ label: 'total', kind: 'const', sortText: '1' }] }),
  details: async () => ({ signature: 'const total: number', documentation: '', tags: [] }),
  hover: async () => ({ from: 0, to: 5, text: 'const total: number', documentation: 'The sum.' }),
  dispose() {},
};
const view = { state: EditorState.create({ doc: 't', selection: { anchor: 1 } }) } as EditorView;
const own = (value: object) => ({ nodeType: 1, custom: value }) as unknown as HTMLElement;
const broken = () => {
  throw new Error('no');
};

const hovered = async (render?: TypescriptOptions['renderHover']) => {
  const tooltip = await hoverSource(client, sourceSync(client), render)(view, 1);
  return tooltip?.create(view).dom as unknown;
};
const detailed = async (renderDetails?: TypescriptOptions['renderDetails']) => {
  const source = completionSource(client, sourceSync(client), { renderDetails });
  const result = (await source(new CompletionContext(view.state, 1, true, view))) as CompletionResult;
  const info = result.options[0]?.info as () => Promise<unknown>;
  return info();
};

beforeEach(() => {
  vi.stubGlobal('document', { createElement: () => new Fake() });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe.each([
  ['the hover', hovered, 'cm-ts-hover'],
  ['details', detailed, 'cm-ts-details'],
] as const)('drawing %s', (_, draw, ours) => {
  it("uses the application's renderer, giving it the answer", async () => {
    await expect(draw(own as never)).resolves.toMatchObject({
      custom: { [ours === 'cm-ts-hover' ? 'text' : 'signature']: 'const total: number' },
    });
  });

  it('draws its own without one', async () => {
    await expect(draw()).resolves.toMatchObject({ className: ours });
  });

  it.each([undefined, 'text', Promise.resolve()])('draws its own where the renderer returns %o', async (made) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(draw((() => made) as never)).resolves.toMatchObject({ className: ours });
    expect(log).toHaveBeenCalledOnce();
  });

  it('draws its own, and logs the error, where the renderer throws', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(draw(broken)).resolves.toMatchObject({ className: ours });
    expect(log).toHaveBeenCalledWith('codemirror-ts: a custom renderer failed', new Error('no'));
  });
});
