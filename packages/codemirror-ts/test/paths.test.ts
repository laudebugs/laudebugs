import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  collectLibs,
  connect,
  createTypeProject,
  createTypeService,
  serve,
  type TypeServiceOptions,
} from '../src/index.js';

const libDir = dirname(createRequire(import.meta.url).resolve('typescript'));
const read = (name: string) => (existsSync(join(libDir, name)) ? readFileSync(join(libDir, name), 'utf8') : undefined);
const libs = collectLibs(['es2022'], read);

const CHECK = 'export const check: number = 1;';
const SOURCE = "import { check } from './lib/check.ts';\nconst total: string = check;";
const IMPORTER = "import { check } from './b.ts';\nconst total: string = check;";
const codes = (found: { code: number }[]) => found.map((item) => item.code);
// TypeScript's numbers for "cannot find module" and "type is not assignable".
const MISSING = 2307;
const MISMATCH = 2322;
const compilerOptions: ts.CompilerOptions = { allowImportingTsExtensions: true };

describe.each([
  ['alone', undefined],
  ['sharing a registry', ts.createDocumentRegistry(true)],
])('files at paths, %s', (_, registry) => {
  const options = (files?: [string, string][]): TypeServiceOptions => ({
    ts,
    libs,
    registry,
    compilerOptions,
    files: new Map(files),
  });
  const service = (fileName: string, source: string, files?: [string, string][]) => {
    const made = createTypeService({ ...options(files), fileName });
    made.update(source);
    return made;
  };

  it('lets a source in a folder import a supplied file, and leads to it', () => {
    const typed = service('examples/a.ts', SOURCE, [['examples/lib/check.ts', CHECK]]);
    expect(codes(typed.diagnostics())).toEqual([MISMATCH]);
    const at = SOURCE.length - 2;
    expect(typed.hover(at)?.text).toContain('const check: number');
    expect(typed.definition(at)[0]).toMatchObject({ file: 'examples/lib/check.ts', here: false });
    expect(typed.imports()).toEqual([]);
  });

  it('resolves a path out of the folder, and JSON', () => {
    const typed = createTypeService({
      ...options([
        ['shared/x.ts', CHECK],
        ['examples/data.json', '{ "name": "a" }'],
      ]),
      compilerOptions: { ...compilerOptions, resolveJsonModule: true },
      fileName: 'examples/a.ts',
    });
    typed.update(
      "import { check } from '../shared/x';\nimport data from './data.json';\nconst n: number = data.name;\ncheck;",
    );
    expect(codes(typed.diagnostics())).toEqual([MISMATCH]);
  });

  it('adds a file a source in a folder was missing', () => {
    const typed = service('examples/a.ts', SOURCE);
    expect(codes(typed.diagnostics())).toEqual([MISSING]);
    typed.addFile('examples/lib/check.ts', CHECK);
    expect(codes(typed.diagnostics())).toEqual([MISMATCH]);
  });

  it('lets documents in folders import each other, one opened after the other asked', () => {
    const project = createTypeProject(options());
    const main = project.file('examples/a.ts');
    main.update(SOURCE);
    expect(codes(main.diagnostics())).toEqual([MISSING]);
    project.file('examples/lib/check.ts').update(CHECK);
    expect(codes(main.diagnostics())).toEqual([MISMATCH]);
  });

  it.each(['', '/a.ts', 'a/../b.ts', './a.ts', 'a//b.ts', 'a\\b.ts', 'a/', '~document1/a.ts', 'x /~document7/y.ts'])(
    'refuses the path %j',
    (path) => {
      const typed = createTypeService(options());
      expect(() => typed.addFile(path, '')).toThrow('not a relative path');
      expect(() => createTypeService(options([[path, '']]))).toThrow('not a relative path');
      expect(() => createTypeProject(options()).file(path)).toThrow('fileName');
    },
  );

  it.each(['globals.d.ts', 'Globals.d.ts', 'lib.es5.d.ts'])('refuses a file at %s', (path) => {
    expect(() => createTypeService(options([[path, '']]))).toThrow('a library or the globals');
  });

  it('holds supplied paths that differ only in case, and refuses a document that does', () => {
    const project = createTypeProject(
      options([
        ['a/x.ts', CHECK],
        ['a/X.ts', CHECK],
        ['b.ts', CHECK],
      ]),
    );
    expect(() => project.file('B.ts')).toThrow('differs only in case');
    project.file('c.ts');
    expect(() => project.file('C.ts')).toThrow('is taken');
    expect(() => project.addFile('C.ts', '')).toThrow('differs only in case');
  });

  it('starts a document over a supplied file with its text, and checks it though nothing imports it', () => {
    const typed = createTypeService({ ...options([['a/b.ts', "const n: number = 'one';"]]), fileName: 'a/b.ts' });
    expect(codes(typed.diagnostics())).toEqual([MISMATCH]);
  });

  it("shows a document's text to its importers, and the newest supplied text once it is disposed of", () => {
    const project = createTypeProject(options([['b.ts', CHECK]]));
    const main = project.file('a.ts');
    main.update(IMPORTER);
    expect(codes(main.diagnostics())).toEqual([MISMATCH]);

    const over = project.file('b.ts');
    expect(over.hover(14)?.text).toContain('check: number');
    over.update("export const check = 'typed';");
    expect(main.diagnostics()).toEqual([]);

    expect(project.addFile('b.ts', 'export const check: boolean = true;')).toBe(false);
    expect(main.diagnostics()).toEqual([]);
    over.dispose();
    expect(main.diagnostics()[0]?.message).toContain("'boolean'");
    expect(project.addFile('b.ts', CHECK)).toBe(true);
    expect(main.diagnostics()[0]?.message).toContain("'number'");
    // Free to be taken again.
    expect(project.file('b.ts').diagnostics()).toEqual([]);
  });

  it('keeps a file first supplied while a document was at its path', () => {
    const project = createTypeProject(options());
    const main = project.file('a.ts');
    main.update(IMPORTER);
    const over = project.file('b.ts');
    over.update("export const check = 'typed';");
    expect(main.diagnostics()).toEqual([]);
    project.addFile('b.ts', CHECK);
    over.dispose();
    expect(codes(main.diagnostics())).toEqual([MISMATCH]);
  });

  it('keeps its supplied files to itself', () => {
    const files: [string, string][] = [['examples/lib/check.ts', CHECK]];
    expect(codes(service('examples/a.ts', SOURCE, files).diagnostics())).toEqual([MISMATCH]);
    const other: [string, string][] = [['examples/lib/check.ts', "export const check: string = '';"]];
    expect(service('examples/a.ts', SOURCE, other).diagnostics()).toEqual([]);
  });
});

describe('a supplied file through a worker', () => {
  const channels: MessageChannel[] = [];
  afterEach(() => {
    for (const channel of channels.splice(0)) {
      channel.port1.close();
      channel.port2.close();
    }
  });
  const files = new Map([
    ['examples/b.ts', "const n: number = 'one';"],
    ['examples/main.ts', "const m: number = 'two';"],
  ]);
  const worker = () => {
    const channel = new MessageChannel();
    channels.push(channel);
    serve(channel.port2, () => createTypeService({ ts, libs, files, fileName: 'examples/main.ts' }), {
      createProject: () => createTypeProject({ ts, libs, files }),
    });
    return connect(channel.port1);
  };

  it('keeps its text until the page sends a source', async () => {
    const client = worker();
    const grouped = client.open({ group: 'pack/one', name: 'examples/b.ts' });
    expect((await client.diagnostics())[0]?.message).toContain("'string'");
    expect(codes(await grouped.diagnostics())).toEqual([MISMATCH]);
    grouped.update('');
    expect(await grouped.diagnostics()).toEqual([]);
  });

  it('starts a service of its own that answers nothing before its first update', async () => {
    const channel = new MessageChannel();
    channels.push(channel);
    serve(channel.port2, () => {
      let source: string | undefined;
      const answer = <T>(value: T) => {
        if (source === undefined) throw new Error('no source yet');
        return value;
      };
      return {
        update(text) {
          source = text;
        },
        diagnostics: () => answer([]),
        completions: (at) => answer({ from: at, to: at, items: [] }),
        hover: () => answer(null),
        dispose() {},
      };
    });
    const client = connect(channel.port1);
    await client.ready;
    client.update('x');
    expect(await client.diagnostics()).toEqual([]);
  });

  it('writes nothing to a service whose warm-up fails, and lets the question say why', async () => {
    const channel = new MessageChannel();
    channels.push(channel);
    const update = vi.fn();
    serve(channel.port2, () => ({
      update,
      diagnostics(): never {
        throw new Error('too deep');
      },
      completions: (at) => ({ from: at, to: at, items: [] }),
      hover: () => null,
      dispose() {},
    }));
    const client = connect(channel.port1);
    await client.ready;
    await expect(client.diagnostics()).rejects.toThrow('too deep');
    expect(update).not.toHaveBeenCalled();
  });

  it('takes a source sent before the worker is ready', async () => {
    const client = worker();
    client.update('const fine = 1;');
    expect(await client.diagnostics()).toEqual([]);
  });
});
