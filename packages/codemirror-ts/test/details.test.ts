import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { CompletionContext, type CompletionResult } from '@codemirror/autocomplete';
import { EditorState } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import type { TypeClient } from '../src/client.js';
import { completionSource, detailsOf, KINDS, sourceSync } from '../src/extensions.js';
import { collectLibs, connect, createTypeService, serve } from '../src/index.js';

const libDir = dirname(createRequire(import.meta.url).resolve('typescript'));
const read = (name: string) => (existsSync(join(libDir, name)) ? readFileSync(join(libDir, name), 'utf8') : undefined);
const libs = collectLibs(['es2022'], read);

const SOURCE = `/**
 * Doubles a number.
 * @param n what to double
 * @deprecated
 */
function doubled(n: number) { return n * 2; }
doub`;

describe('the service', () => {
  const service = createTypeService({ ts, libs });
  service.update(SOURCE);

  it('gives the signature, documentation and tags of one completion', () => {
    expect(service.details(SOURCE.length, { label: 'doubled' })).toEqual({
      signature: 'function doubled(n: number): number',
      documentation: 'Doubles a number.',
      tags: [
        { name: 'param', text: 'n what to double' },
        { name: 'deprecated', text: '' },
      ],
    });
  });

  it('has none for a name that is not offered, or a place outside the source', () => {
    expect(service.details(SOURCE.length, { label: 'nothing' })).toBeNull();
    expect(service.details(-1, { label: 'doubled' })).toBeNull();
  });

  it('gives details of a suggested string value', () => {
    const own = createTypeService({ ts, libs });
    const source = "const side: 'left' | 'right' = ''";
    own.update(source);
    expect(own.details(source.length - 1, { label: 'left' })?.signature).toBe('left');
  });
});

describe('across the worker', () => {
  it('answers through the client', async () => {
    const channel = new MessageChannel();
    serve(channel.port2, () => createTypeService({ ts, libs }));
    const client = connect(channel.port1);
    client.update(SOURCE);
    await expect(client.details(SOURCE.length, { label: 'doubled' })).resolves.toMatchObject({
      documentation: 'Doubles a number.',
    });
    client.dispose();
    channel.port1.close();
    channel.port2.close();
  });
});

describe('the editor', () => {
  const asked: unknown[] = [];
  const client: TypeClient = {
    ready: Promise.resolve(),
    update() {},
    diagnostics: async () => [],
    completions: async (position) => ({
      from: position,
      to: position,
      items: [{ label: 'a', kind: 'const', sortText: '1', source: 'there', data: 7 }],
    }),
    hover: async () => null,
    async details(position, entry) {
      asked.push([position, entry]);
      return { signature: 'const a: 1', documentation: '', tags: [] };
    },
    dispose() {},
  };
  const offered = async (options?: { details: boolean }) => {
    const state = EditorState.create({ doc: 'x.', selection: { anchor: 2 } });
    const view = { state } as EditorView;
    const context = new CompletionContext(state, 2, false, view);
    const result = (await completionSource(client, sourceSync(client), options)(context)) as CompletionResult;
    return { view, option: result.options[0] };
  };

  it('asks nothing until a suggestion is selected', async () => {
    const { option } = await offered();
    expect(typeof option?.info).toBe('function');
    expect(asked).toEqual([]);
  });

  it('offers no details when they are switched off', async () => {
    expect((await offered({ details: false })).option?.info).toBeUndefined();
  });

  it('passes the entry back as it came, and drops an answer about text that has changed', async () => {
    const { view } = await offered();
    const entry = { label: 'a', source: 'there', data: 7 };
    expect(await detailsOf(client, sourceSync(client), view, entry)).toMatchObject({ signature: 'const a: 1' });
    expect(asked.at(-1)).toEqual([2, entry]);
    const answer = detailsOf(client, sourceSync(client), view, entry);
    (view as { state: EditorState }).state = EditorState.create({ doc: 'changed' });
    expect(await answer).toBeNull();
  });

  it('has an icon for every kind TypeScript names', () => {
    const drawn = [
      'class',
      'constant',
      'enum',
      'function',
      'interface',
      'keyword',
      'method',
      'namespace',
      'property',
      'text',
      'type',
      'variable',
    ];
    for (const kind of Object.values(ts.ScriptElementKind))
      expect(drawn, `no icon for "${kind}"`).toContain(KINDS[kind]);
  });
});
