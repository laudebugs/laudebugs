import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import ts from 'typescript';
import { afterEach, describe, expect, it } from 'vitest';
import { collectLibs, createTypeService, type TypeService } from '../src/index.js';

const libDir = dirname(createRequire(import.meta.url).resolve('typescript'));
const read = (name: string) => (existsSync(join(libDir, name)) ? readFileSync(join(libDir, name), 'utf8') : undefined);
const libs = collectLibs(['es2022'], read);
const globals = 'declare const console: { log(...data: unknown[]): void };';

let service: TypeService | undefined;
const open = (source: string) => {
  service = createTypeService({ ts, libs, globals });
  service.update(source);
  return service;
};
afterEach(() => service?.dispose());

/** The position marked by the last `|` in the text, and the text without it; earlier ones are TypeScript's. */
const at = (marked: string) => {
  const position = marked.lastIndexOf('|');
  return { position, source: marked.slice(0, position) + marked.slice(position + 1) };
};
const labels = (found: { items: { label: string }[] }) => found.items.map((item) => item.label);

describe('collectLibs', () => {
  it('follows the references of a library', () => {
    expect([...libs.keys()]).toEqual(expect.arrayContaining(['lib.es2022.d.ts', 'lib.es5.d.ts']));
    expect(libs.has('lib.dom.d.ts')).toBe(false);
  });

  it('names the file it cannot find', () => {
    expect(() => collectLibs(['nothing'], read)).toThrow('lib.nothing.d.ts');
  });
});

describe('diagnostics', () => {
  it('is empty for correct code, with top-level await and the supplied globals', () => {
    expect(open('const n = await Promise.resolve(1);\nconsole.log(n.toFixed());').diagnostics()).toEqual([]);
  });

  it('places a type error', () => {
    const [error] = open("const n: number = 'x';").diagnostics();
    expect(error).toMatchObject({ from: 6, to: 7, severity: 'error', code: 2322 });
  });

  it('reports a syntax error', () => {
    expect(
      open('const = 1;')
        .diagnostics()
        .map((item) => item.code),
    ).toContain(1134);
  });

  it('knows nothing of the DOM unless its library is loaded', () => {
    expect(open('document.title;').diagnostics()[0]?.message).toContain("Cannot find name 'document'");
  });

  it('follows updates', () => {
    const current = open("const n: number = 'x';");
    current.update('const n: number = 1;');
    expect(current.diagnostics()).toEqual([]);
  });

  it('refuses imports of other packages as unknown modules', () => {
    expect(open("import x from 'somewhere';\nx;").diagnostics()[0]?.code).toBe(2307);
  });

  it.each(['declare const x: Nope;', 'declare const ;'])('reports a mistake in the globals: %s', (broken) => {
    service = createTypeService({ ts, libs, globals: broken });
    service.update('const a = 1;');
    expect(service.diagnostics()[0]).toMatchObject({ from: 0, to: 0, message: expect.stringContaining('globals: ') });
  });

  it('ignores a lib compiler option, since the libraries are the files passed in', () => {
    service = createTypeService({ ts, libs, compilerOptions: { lib: ['lib.dom.d.ts'] } });
    service.update('const a = 1;');
    expect(service.diagnostics()).toEqual([]);
  });

  it('shows a bad compiler option at the start of the source', () => {
    service = createTypeService({ ts, libs, compilerOptions: { isolatedDeclarations: true, declaration: false } });
    service.update('export const a = 1;');
    expect(service.diagnostics()[0]).toMatchObject({ from: 0, severity: 'error' });
  });
});

describe('completions', () => {
  it('offers the members after a dot', () => {
    const { position, source } = at('const g = { count: () => 1 };\ng.|');
    const found = open(source).completions(position);
    expect(found.from).toBe(position);
    expect(labels(found)).toEqual(['count']);
  });

  it('says where the word being typed begins', () => {
    const { position, source } = at('const total = 1;\ntot|');
    const found = open(source).completions(position);
    expect(found.from).toBe(position - 3);
    expect(labels(found)).toContain('total');
  });

  /** What the source becomes when the entry `label` is chosen at the marked position. */
  const accept = (marked: string, label: string) => {
    const { position, source } = at(marked);
    const found = open(source).completions(position);
    expect(labels(found)).toContain(label);
    return source.slice(0, found.from) + label + source.slice(found.to);
  };

  it.each([
    ["const a: 'foo-bar' | 'baz' = 'foo-b|';", 'foo-bar', "const a: 'foo-bar' | 'baz' = 'foo-bar';"],
    ["const o = { 'a-b': 1 };\no['a-|'];", 'a-b', "const o = { 'a-b': 1 };\no['a-b'];"],
    ["const a: 'x y' = 'x |';", 'x y', "const a: 'x y' = 'x y';"],
    ['class A { #foo = 1; m() { this.#f| } }', '#foo', 'class A { #foo = 1; m() { this.#foo } }'],
    ['class A { #foo = 1; m() { this.#| } }', '#foo', 'class A { #foo = 1; m() { this.#foo } }'],
    ["const a: 'abc' = 'a|bc';", 'abc', "const a: 'abc' = 'abc';"],
    ["const a: 'abc' = `a|bc`;", 'abc', "const a: 'abc' = `abc`;"],
    ['const abc = 1;\n\\u0061|', 'abc', 'const abc = 1;\nabc'],
  ])('accepting a suggestion in %j replaces what was typed', (marked, label, result) => {
    expect(accept(marked, label)).toBe(result);
  });

  // Inside a string with nothing to suggest, the word before the position is found with a pattern. Run over the
  // whole text before the position it grows quadratically: this source took seconds per request.
  it('stays quick after a very long run of letters', { timeout: 2000 }, () => {
    const source = `const data = '${'A'.repeat(50_000)}';`;
    const position = source.length - 2;
    const current = open(source);
    for (let i = 0; i < 3; i++)
      expect(current.completions(position)).toMatchObject({ from: position - 512, to: position });
  });

  it('is empty for a position outside the text', () => {
    const current = open('const total = 1;');
    for (const position of [-1, 999, 1.5]) expect(current.completions(position).items).toEqual([]);
  });
});

describe('hover', () => {
  it('gives the type and its documentation', () => {
    const { position, source } = at('/** How many. */\nconst to|tal = 1;');
    expect(open(source).hover(position)).toEqual({
      from: source.indexOf('total'),
      to: source.indexOf('total') + 5,
      text: 'const total: 1',
      documentation: 'How many.',
    });
  });

  it('is null where there is nothing, or outside the text', () => {
    const current = open('const a = 1;\n\n');
    expect(current.hover(13)).toBeNull();
    expect(current.hover(999)).toBeNull();
  });
});

it('returns only plain data', () => {
  const current = open("const n: number = 'x';\nn.");
  for (const value of [current.diagnostics(), current.completions(25), current.hover(6)]) {
    expect(structuredClone(value)).toEqual(value);
  }
});

it.each([
  './a.ts',
  '/main.ts',
  'main',
  'main.js',
  'a/.ts',
  'a/b.d.ts',
  '/a.ts',
  'globals.d.ts',
  'Globals.ts',
  'Lib.es5.d.ts',
  'main.d.ts',
  'a.d.css.ts',
])('refuses the file name %s at the start', (fileName) => {
  expect(() => createTypeService({ ts, libs, globals, fileName })).toThrow('fileName');
});

it('type-checks .tsx once the globals declare the elements, as the readme says', () => {
  service = createTypeService({
    ts,
    libs,
    globals: 'declare namespace JSX { interface IntrinsicElements { [name: string]: unknown } }',
    fileName: 'main.tsx',
    compilerOptions: { jsx: ts.JsxEmit.Preserve },
  });
  service.update('export const view = <div />;');
  expect(service.diagnostics()).toEqual([]);
});

it('refuses to start without libraries', () => {
  expect(() => createTypeService({ ts, libs: new Map() })).toThrow('collectLibs');
});
