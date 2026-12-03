import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { collectLibs, createTypeProject, createTypeService, type TypeServiceOptions } from '../src/index.js';

const libDir = dirname(createRequire(import.meta.url).resolve('typescript'));
const read = (name: string) => (existsSync(join(libDir, name)) ? readFileSync(join(libDir, name), 'utf8') : undefined);
const libs = collectLibs(['es2022'], read);

const codes = (found: { code: number }[]) => found.map((item) => item.code);
// TypeScript's numbers for "cannot find module" and "type is not assignable".
const MISSING = 2307;
const MISMATCH = 2322;

const SOURCE = "import { price } from 'shop';\nconst total: string = price;";
const SHOP = 'node_modules/.pnpm/shop@1/node_modules/shop';
const DEP = 'node_modules/.pnpm/dep@1/node_modules/dep';
const BESIDE = 'node_modules/.pnpm/shop@1/node_modules/dep';
const PRICE = "import type { N } from 'dep';\nexport declare const price: N;";
// As pnpm lays packages out: `shop` and its own dependency are links into the store.
const FILES: [string, string][] = [
  [`${SHOP}/package.json`, '{ "name": "shop", "types": "index.d.ts" }'],
  [`${SHOP}/index.d.ts`, PRICE],
  [`${DEP}/index.d.ts`, 'export type N = number;'],
];
const LINKS: [string, string][] = [
  ['node_modules/shop', SHOP],
  [BESIDE, DEP],
];

describe.each([
  ['alone', undefined],
  ['sharing a registry', ts.createDocumentRegistry(true)],
])('links, %s', (_, registry) => {
  const options = (files = FILES, links = LINKS): TypeServiceOptions => ({
    ts,
    libs,
    registry,
    files: new Map(files),
    links: new Map(links),
  });
  const service = (files = FILES, links = LINKS, source = SOURCE) => {
    const made = createTypeService(options(files, links));
    made.update(source);
    return made;
  };

  it('resolves a linked package, and its dependencies from its real folder', () => {
    expect(codes(service().diagnostics())).toEqual([MISMATCH]);
    expect(codes(service(FILES, []).diagnostics())).toEqual([MISSING]);
    // Without the dependency's link the type is unknown, and the mismatch goes.
    expect(service(FILES, LINKS.slice(0, 1)).diagnostics()).toEqual([]);
  });

  it('names the real path when going to a definition', () => {
    expect(service().definition(SOURCE.length - 2)[0]).toMatchObject({ file: `${SHOP}/index.d.ts`, here: false });
  });

  it('links a file', () => {
    const typed = service(
      [['store/shop.d.ts', 'export declare const price: number;']],
      [['node_modules/shop/index.d.ts', 'store/shop.d.ts']],
    );
    expect(codes(typed.diagnostics())).toEqual([MISMATCH]);
    expect(typed.definition(SOURCE.length - 2)[0]).toMatchObject({ file: 'store/shop.d.ts' });
  });

  it('takes the longest of the links over a path', () => {
    const typed = service(
      [
        ['a/shop/index.d.ts', 'export declare const price: string;'],
        ['b/index.d.ts', 'export declare const price: number;'],
      ],
      [
        ['node_modules', 'a'],
        ['node_modules/shop', 'b'],
      ],
    );
    expect(codes(typed.diagnostics())).toEqual([MISMATCH]);
  });

  it('follows a link to a link', () => {
    const typed = service(
      [['store/index.d.ts', 'export declare const price: number;']],
      [
        ['node_modules/shop', 'other/node_modules/shop'],
        ['other/node_modules/shop', 'store'],
      ],
    );
    expect(codes(typed.diagnostics())).toEqual([MISMATCH]);
  });

  // A folder link of a pack may hold a package's `package.json` only at the linked path.
  it('uses a file supplied only under a link', () => {
    const typed = service(
      [
        ['node_modules/shop/package.json', '{ "name": "shop", "exports": { ".": "./src/main.ts" } }'],
        ['packages/shop/src/main.ts', 'export const price: number = 1;'],
      ],
      [['node_modules/shop', 'packages/shop']],
    );
    expect(codes(typed.diagnostics())).toEqual([MISMATCH]);
    expect(typed.definition(SOURCE.length - 2)[0]).toMatchObject({ file: 'packages/shop/src/main.ts' });
  });

  it('reads a whole package supplied only under a link', () => {
    const typed = service(
      [['node_modules/shop/index.d.ts', 'export declare const price: number;']],
      [['node_modules/shop', 'packages/shop']],
    );
    expect(codes(typed.diagnostics())).toEqual([MISMATCH]);
  });

  // TypeScript asks for the real path of a package's file, not of what that file imports by a relative path.
  it('loads a package supplied only under a link once, however it is reached', () => {
    const typed = service(
      [
        ['node_modules/shop/index.d.ts', "export { Thing } from './thing';"],
        ['packages/shop/thing.d.ts', 'export declare class Thing { private secret; }'],
      ],
      [['node_modules/shop', 'packages/shop']],
      "import { Thing } from 'shop';\nimport type { Thing as Same } from 'shop/thing';\nconst a: Thing = null! as Same;",
    );
    expect(typed.diagnostics()).toEqual([]);
    typed.addFile('packages/shop/thing.d.ts', 'export declare class Other {}');
    expect(typed.diagnostics()).not.toEqual([]);
  });

  it("reads a real folder's package.json", () => {
    const typed = service(
      [
        ['store/package.json', '{ "types": "lib/main.d.ts" }'],
        ['store/lib/main.d.ts', 'export declare const price: number;'],
      ],
      [['node_modules/shop', 'store']],
    );
    expect(codes(typed.diagnostics())).toEqual([MISMATCH]);
  });

  it('loads modules from the real path where both paths hold a file', () => {
    const typed = service(
      [
        ['node_modules/shop/index.d.ts', 'export declare const price: string;'],
        ['packages/shop/index.d.ts', 'export declare const price: number;'],
      ],
      [['node_modules/shop', 'packages/shop']],
    );
    expect(codes(typed.diagnostics())).toEqual([MISMATCH]);
  });

  it('starts a document at a real path with the text supplied only under the link', () => {
    const project = createTypeProject(
      options(
        [['node_modules/shop/index.ts', 'export const price: number = 1;']],
        [['node_modules/shop', 'packages/shop']],
      ),
    );
    const main = project.file('main.ts');
    main.update(SOURCE);
    const shop = project.file('packages/shop/index.ts');
    expect(shop.hover(14)?.text).toContain('price: number');
    shop.update("export const price: string = '';");
    expect(main.diagnostics()).toEqual([]);
    shop.dispose();
    expect(codes(main.diagnostics())).toEqual([MISMATCH]);
  });

  const chain = (length: number): [string, string][] =>
    Array.from({ length }, (_, i) => [
      i === 0 ? 'node_modules/shop' : `s${i}/node_modules/shop`,
      i === length - 1 ? 'store' : `s${i + 1}/node_modules/shop`,
    ]);

  it('follows 40 links, and refuses a chain of 41', () => {
    const files: [string, string][] = [['store/index.d.ts', 'export declare const price: number;']];
    expect(codes(service(files, chain(40)).diagnostics())).toEqual([MISMATCH]);
    expect(() => service(files, chain(41))).toThrow('too many');
  });

  it('refuses a document under links however far they lead', () => {
    const project = createTypeProject(
      options(
        [],
        [
          ['x/node_modules/k1', 'y/node_modules'],
          ['y/node_modules/k2', 'x/node_modules'],
        ],
      ),
    );
    expect(() => project.file(`x/node_modules/${'k1/k2/'.repeat(30)}a.ts`)).toThrow('under a link');
  });

  it.each(['globals.d.ts', 'lib.es5.d.ts'])('refuses a link to %s', (to) => {
    expect(() => createTypeService(options([], [['node_modules/shop.d.ts', to]]))).toThrow('a library or the globals');
  });

  const NUMBER = 'export declare const price: number;';
  const STRING = 'export declare const price: string;';

  it('sees a change to a file supplied only under a link', () => {
    const typed = service([['node_modules/shop/index.d.ts', NUMBER]], [['node_modules/shop', 'packages/shop']]);
    expect(codes(typed.diagnostics())).toEqual([MISMATCH]);
    typed.addFile('node_modules/shop/index.d.ts', STRING);
    expect(typed.diagnostics()).toEqual([]);
  });

  it('answers with the copy supplied last of those under several links to one path', () => {
    const typed = service(
      [
        ['node_modules/other/index.d.ts', NUMBER],
        ['node_modules/shop/index.d.ts', NUMBER],
      ],
      [
        ['node_modules/other', 'store'],
        ['node_modules/shop', 'store'],
      ],
    );
    expect(codes(typed.diagnostics())).toEqual([MISMATCH]);
    typed.addFile('node_modules/other/index.d.ts', STRING);
    expect(typed.diagnostics()).toEqual([]);
  });

  it('reads a package.json supplied at both paths at the linked one', () => {
    const typed = service(
      [
        ['node_modules/shop/package.json', '{ "types": "x.d.ts" }'],
        ['store/package.json', '{ "types": "y.d.ts" }'],
        ['store/x.d.ts', NUMBER],
        ['store/y.d.ts', STRING],
      ],
      [['node_modules/shop', 'store']],
    );
    expect(codes(typed.diagnostics())).toEqual([MISMATCH]);
  });

  it('refuses names differing only in case from where a supplied file counts as being', () => {
    const links: [string, string][] = [['node_modules/shop', 'p']];
    const before = createTypeProject(options([['node_modules/shop/index.ts', '']], links));
    expect(() => before.file('p/Index.ts')).toThrow('differs only in case');
    const after = createTypeProject(options([], links));
    after.file('p/index.ts');
    expect(() => after.addFile('node_modules/shop/Index.ts', '')).toThrow('differs only in case');
  });

  it('keeps links under preserveSymlinks', () => {
    const typed = createTypeService({ ...options(), compilerOptions: { preserveSymlinks: true } });
    typed.update(SOURCE);
    expect(codes(typed.diagnostics())).toEqual([MISMATCH]);
  });

  it('leaves an import unresolved where a link leads to nothing', () => {
    expect(codes(service([], [['node_modules/shop', 'nowhere']]).diagnostics())).toEqual([MISSING]);
  });

  it('sees a file added at a real path, and a change to it', () => {
    const typed = service([], [['node_modules/shop', 'packages/shop']]);
    expect(codes(typed.diagnostics())).toEqual([MISSING]);
    typed.addFile('packages/shop/index.d.ts', 'export declare const price: number;');
    expect(codes(typed.diagnostics())).toEqual([MISMATCH]);
    typed.addFile('packages/shop/index.d.ts', 'export declare const price: string;');
    expect(typed.diagnostics()).toEqual([]);
  });

  it('shows a document at a real path to those who import the package', () => {
    const project = createTypeProject(options([], [['node_modules/shop', 'packages/shop']]));
    const main = project.file('main.ts');
    main.update(SOURCE);
    const shop = project.file('packages/shop/index.ts');
    shop.update('export const price: number = 1;');
    expect(codes(main.diagnostics())).toEqual([MISMATCH]);
    shop.update("export const price: string = '';");
    expect(main.diagnostics()).toEqual([]);
  });

  it.each(['node_modules/shop', 'node_modules/shop/a.ts'])('refuses a document at %s', (name) => {
    const project = createTypeProject(options([], [['node_modules/shop', 'packages/shop']]));
    expect(() => project.file(name.endsWith('.ts') ? name : `${name}/index.ts`)).toThrow('under a link');
  });

  it.each([
    ['packages/shop', 'store', 'no node_modules part'],
    ['node_modules/../shop', 'store', 'not a relative path'],
    ['node_modules/shop', '/store', 'not a relative path'],
    ['node_modules/shop', 'node_modules/shop', 'leads back'],
    ['node_modules/shop', 'node_modules/shop/inner', 'leads back'],
  ])('refuses the link %s to %s', (from, to, why) => {
    expect(() => createTypeService(options([], [[from, to]]))).toThrow(why);
  });

  it.each([
    [
      ['a/node_modules', 'b/node_modules'],
      ['b/node_modules', 'a/node_modules'],
    ],
    [
      ['a/node_modules', 'b/node_modules'],
      ['b/node_modules/x', 'a/node_modules/x/y'],
    ],
  ] as [string, string][][])('refuses links in a circle: %j', (...links) => {
    expect(() => createTypeService(options([], links))).toThrow('leads back');
  });
});
