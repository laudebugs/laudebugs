import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { EditorState, type TransactionSpec } from '@codemirror/state';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import type { TypeClient } from '../src/client.js';
import { goToDefinition, sourceSync } from '../src/extensions.js';
import { collectLibs, connect, createTypeService, type Definition, serve } from '../src/index.js';

const libDir = dirname(createRequire(import.meta.url).resolve('typescript'));
const read = (name: string) => (existsSync(join(libDir, name)) ? readFileSync(join(libDir, name), 'utf8') : undefined);
const libs = collectLibs(['es2022'], read);
const globals = 'declare const HOST: string;';

const SOURCE = 'const answer = 42;\nanswer;\nHOST;\nMath;\nconst';
const at = (needle: string) => SOURCE.lastIndexOf(needle) + 1;

describe.each([
  ['alone', undefined],
  ['sharing a registry', ts.createDocumentRegistry(true)],
])('the service, %s', (_, registry) => {
  const service = createTypeService({ ts, libs, globals, registry });
  service.update(SOURCE);

  it('finds a definition in the source', () => {
    expect(service.definition(at('answer'))).toEqual([{ file: 'main.ts', here: true, from: 6, to: 12 }]);
  });

  it('names the globals and libraries without a folder of its own', () => {
    expect(service.definition(at('HOST'))[0]).toMatchObject({ file: 'globals.d.ts', here: false });
    expect(service.definition(at('Math'))[0]).toMatchObject({ file: 'lib.es5.d.ts', here: false });
  });

  it('finds none at a keyword or outside the source', () => {
    expect(service.definition(SOURCE.length - 2)).toEqual([]);
    expect(service.definition(-1)).toEqual([]);
  });
});

it('answers through the client', async () => {
  const channel = new MessageChannel();
  serve(channel.port2, () => createTypeService({ ts, libs }));
  const client = connect(channel.port1);
  client.update(SOURCE);
  await expect(client.definition(at('answer'))).resolves.toMatchObject([{ here: true, from: 6 }]);
  client.dispose();
  channel.port1.close();
  channel.port2.close();
});

describe('going there', () => {
  const editor = (found: Definition[], meanwhile?: (view: { state: EditorState }) => void) => {
    const moves: TransactionSpec[] = [];
    const handed: Definition[] = [];
    const view = {
      state: EditorState.create({ doc: SOURCE }),
      dispatch: (spec: TransactionSpec) => void moves.push(spec),
    };
    const client: TypeClient = {
      ready: Promise.resolve(),
      update() {},
      diagnostics: async () => [],
      completions: async () => ({ from: 0, to: 0, items: [] }),
      hover: async () => null,
      async definition() {
        meanwhile?.(view);
        return found;
      },
      dispose() {},
    };
    const go = () => goToDefinition(client, sourceSync(client), view, 20, (definition) => handed.push(definition));
    return { go, moves, handed };
  };
  const local = { file: 'main.ts', here: true, from: 6, to: 12 };
  const library = { file: 'lib.es5.d.ts', here: false, from: 1, to: 2 };

  it('selects a definition in the source, preferring it to one elsewhere', async () => {
    const { go, moves, handed } = editor([library, local]);
    await go();
    expect(moves).toEqual([{ selection: { anchor: 6, head: 12 }, scrollIntoView: true }]);
    expect(handed).toEqual([]);
  });

  it('hands on a definition elsewhere without moving', async () => {
    const { go, moves, handed } = editor([library]);
    await go();
    expect([moves, handed]).toEqual([[], [library]]);
  });

  it('does nothing where there is none', async () => {
    const { go, moves, handed } = editor([]);
    await go();
    expect([moves, handed]).toEqual([[], []]);
  });

  it('leaves a reader who has moved on where they are', async () => {
    const { go, moves } = editor([local], (view) => {
      view.state = view.state.update({ selection: { anchor: 3 } }).state;
    });
    await go();
    expect(moves).toEqual([]);
  });
});
