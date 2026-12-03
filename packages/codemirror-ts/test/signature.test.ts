import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { EditorState } from '@codemirror/state';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import type { TypeClient } from '../src/client.js';
import { signatureAt, sourceSync } from '../src/extensions.js';
import { collectLibs, connect, createTypeService, serve } from '../src/index.js';

const libDir = dirname(createRequire(import.meta.url).resolve('typescript'));
const read = (name: string) => (existsSync(join(libDir, name)) ? readFileSync(join(libDir, name), 'utf8') : undefined);
const libs = collectLibs(['es2022'], read);
const service = createTypeService({ ts, libs });

/** The help at the | in a source. */
const at = (marked: string) => {
  const position = marked.indexOf('|');
  service.update(marked.slice(0, position) + marked.slice(position + 1));
  return service.signatureHelp(position);
};
const active = (marked: string) => {
  const help = at(marked);
  if (!help) return null;
  const signature = help.signatures[help.active] as string;
  return { signature, parameter: help.parameter && signature.slice(help.parameter.from, help.parameter.to) };
};

const PAD = 'declare function pad(text: string, width: number): string;\n';

describe('the service', () => {
  it('gives the signature and the parameter being typed', () => {
    expect(active(`${PAD}pad(|`)).toEqual({
      signature: 'pad(text: string, width: number): string',
      parameter: 'text: string',
    });
    expect(active(`${PAD}pad('a', |)`)?.parameter).toBe('width: number');
    expect(active(`${PAD}pad('a', 1, |)`)?.parameter).toBeNull();
  });

  it('gives every overload, and the one that fits', () => {
    const source =
      'declare function at(index: number): string;\ndeclare function at(row: number, column: number): string;\nat(1, |)';
    expect(at(source)?.signatures).toHaveLength(2);
    expect(at(source)?.active).toBe(1);
    expect(active(source)?.parameter).toBe('column: number');
  });

  it('keeps marking a parameter that takes any number', () => {
    expect(active('declare function all(...ids: number[]): void;\nall(1, 2, 3, |)')?.parameter).toBe(
      '...ids: number[]',
    );
  });

  it('keeps a long signature on one line, with the offsets right', () => {
    const found = active('declare function f(options: { a: 1; b: 2 }, last: string): void;\nf(null!, |)');
    expect(found?.signature).not.toContain('\n');
    expect(found?.parameter).toBe('last: string');
  });

  it.each([
    ['outside any call', 'const a = 1;|'],
    ['after the call', `${PAD}pad('a', 1)|`],
    ['in the body of a function passed to a call', '[1].map((n) => {\n  |\n});'],
    ['in the brackets of a condition', 'if (|) {}'],
    ['past the end', 'a|'.replace('a', '')],
  ])('has none %s', (_, source) => {
    expect(at(source)).toBeNull();
  });
});

describe('across the worker and into the editor', () => {
  it('answers through the client', async () => {
    const channel = new MessageChannel();
    serve(channel.port2, () => createTypeService({ ts, libs }));
    const client = connect(channel.port1);
    client.update(`${PAD}pad(`);
    await expect(client.signatureHelp(PAD.length + 4)).resolves.toMatchObject({ active: 0 });
    client.dispose();
    channel.port1.close();
    channel.port2.close();
  });

  it('drops an answer about an editor that has moved on', async () => {
    const view = { state: EditorState.create({ doc: 'f(', selection: { anchor: 2 } }) };
    let move = false;
    const client: TypeClient = {
      ready: Promise.resolve(),
      update() {},
      diagnostics: async () => [],
      completions: async () => ({ from: 0, to: 0, items: [] }),
      hover: async () => null,
      async signatureHelp() {
        if (move) view.state = EditorState.create({ doc: 'f(', selection: { anchor: 0 } });
        return { signatures: ['f(): void'], active: 0, parameter: null };
      },
      dispose() {},
    };
    expect(await signatureAt(client, sourceSync(client), view)).toMatchObject({ at: 2 });
    move = true;
    expect(await signatureAt(client, sourceSync(client), view)).toBeUndefined();
  });
});
