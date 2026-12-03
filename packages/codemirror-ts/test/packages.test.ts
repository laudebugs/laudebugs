import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { collectLibs, connect, createTypeProject, createTypeService, serve } from '../src/index.js';

const libDir = dirname(createRequire(import.meta.url).resolve('typescript'));
const read = (name: string) => (existsSync(join(libDir, name)) ? readFileSync(join(libDir, name), 'utf8') : undefined);
const libs = collectLibs(['es2022'], read);

const SOURCE = "import { price } from 'shop';\nconst total: string = price;";
const TYPES = 'export declare const price: number;';
const codes = (found: { code: number }[]) => found.map((item) => item.code);
// TypeScript's numbers for "cannot find module" and "type is not assignable".
const MISSING = 2307;
const MISMATCH = 2322;

describe.each([
  ['alone', undefined],
  ['sharing a registry', ts.createDocumentRegistry(true)],
])('types of packages, %s', (_, registry) => {
  const service = (files?: Map<string, string>) => {
    const made = createTypeService({ ts, libs, registry, files });
    made.update(SOURCE);
    return made;
  };

  it('is one clear error without them, which goes once they are added', () => {
    const typed = service();
    const [missing, ...others] = typed.diagnostics();
    expect([missing?.code, others]).toEqual([MISSING, []]);
    expect(missing?.message).toContain("'shop'");
    typed.addFile('node_modules/shop/index.d.ts', TYPES);
    expect(codes(typed.diagnostics())).toEqual([MISMATCH]);
  });

  it('takes them from the start, and a replacement later', () => {
    const typed = service(new Map([['node_modules/shop/index.d.ts', TYPES]]));
    expect(codes(typed.diagnostics())).toEqual([MISMATCH]);
    typed.addFile('node_modules/shop/index.d.ts', 'export declare const price: string;');
    expect(typed.diagnostics()).toEqual([]);
    expect(typed.hover(SOURCE.length - 2)?.text).toContain('const price: string');
    expect(typed.definition(SOURCE.length - 2)[0]).toMatchObject({ file: 'node_modules/shop/index.d.ts', here: false });
  });

  it('follows the types field of a package.json, in whichever order the files come', () => {
    const typed = service();
    typed.addFile('node_modules/shop/lib/main.d.ts', TYPES);
    expect(codes(typed.diagnostics())).toEqual([MISSING]);
    typed.addFile('node_modules/shop/package.json', JSON.stringify({ name: 'shop', types: 'lib/main.d.ts' }));
    expect(codes(typed.diagnostics())).toEqual([MISMATCH]);
  });

  it('follows exports, scoped names and @types', () => {
    const typed = createTypeService({ ts, libs, registry });
    typed.update(
      "import { price } from '@acme/shop/prices';\nimport { weight } from 'scales';\nconst a: string = price + weight;",
    );
    typed.addFile(
      'node_modules/@acme/shop/package.json',
      JSON.stringify({ exports: { './prices': { types: './p.d.ts' } } }),
    );
    typed.addFile('node_modules/@acme/shop/p.d.ts', TYPES);
    typed.addFile('node_modules/@types/scales/index.d.ts', 'export declare const weight: number;');
    expect(codes(typed.diagnostics())).toEqual([MISMATCH]);
  });

  it('brings in nothing that is not imported', () => {
    const typed = createTypeService({ ts, libs, registry });
    typed.addFile('node_modules/shop/index.d.ts', 'declare global { const smuggled: number } export {};');
    typed.update('smuggled;');
    expect(codes(typed.diagnostics())).toEqual([2304]);
  });
});

it('shares what is added with the whole project', () => {
  const project = createTypeProject({ ts, libs });
  const main = project.file('main.ts');
  main.update(SOURCE);
  expect(codes(main.diagnostics())).toEqual([MISSING]);
  project.file('other.ts').addFile('node_modules/shop/index.d.ts', TYPES);
  expect(codes(main.diagnostics())).toEqual([MISMATCH]);
});

it.each([
  'shop.d.ts',
  '/node_modules/shop/index.d.ts',
  'node_modules',
  'node_modules/',
  'node_modules/../main.ts',
  'node_modules/shop/./index.d.ts',
  'node_modules//index.d.ts',
  'other/node_modules/shop.d.ts',
])('refuses %s', (path) => {
  const typed = createTypeService({ ts, libs });
  expect(() => typed.addFile(path, '')).toThrow('node_modules');
  expect(() => createTypeService({ ts, libs, files: new Map([[path, '']]) })).toThrow('node_modules');
});

it('makes the language service anew once after files are added, and never otherwise', () => {
  const made = vi.fn(ts.createLanguageService);
  const typed = createTypeService({ ts: { ...ts, createLanguageService: made }, libs });
  typed.update(SOURCE);
  typed.diagnostics();
  typed.completions(3);
  expect(made).toHaveBeenCalledTimes(1);
  typed.addFile('node_modules/shop/package.json', '{ "types": "a.d.ts" }');
  typed.addFile('node_modules/shop/a.d.ts', TYPES);
  typed.addFile('node_modules/shop/b.d.ts', 'export declare const price: string;');
  expect(made).toHaveBeenCalledTimes(1);
  expect(codes(typed.diagnostics())).toEqual([MISMATCH]);
  typed.hover(SOURCE.length - 2);
  expect(made).toHaveBeenCalledTimes(2);
  // An import already resolved is led elsewhere by a new package.json.
  typed.addFile('node_modules/shop/package.json', '{ "types": "b.d.ts" }');
  expect(typed.diagnostics()).toEqual([]);
  // The same text again is no addition.
  typed.addFile('node_modules/shop/b.d.ts', 'export declare const price: string;');
  typed.diagnostics();
  expect(made).toHaveBeenCalledTimes(3);
  typed.dispose();
});

it('lists the packages imported, each once', () => {
  const typed = createTypeService({ ts, libs });
  typed.update(
    [
      "import { a } from 'shop';",
      "import type { B } from '@acme/shop/prices';",
      "export * from 'shop/more';",
      "const c = await import('lazy');",
      "import './near';",
      "import '/far';",
      "import '#own';",
      "import fs from 'node:fs';",
      'const text = "import x from \'quoted\'";',
      "// import y from 'commented';",
    ].join('\n'),
  );
  // Not node:fs, which no supplied file could answer.
  expect(typed.imports()).toEqual(['shop', '@acme/shop', 'lazy']);
});

// Asserted on the settings themselves: TypeScript 6 resolves ES modules this way unasked, but 5, also allowed, does not.
it.each([
  ['by default', undefined, ts.ModuleResolutionKind.Bundler],
  ['for preserved modules', { module: ts.ModuleKind.Preserve }, ts.ModuleResolutionKind.Bundler],
  ['for CommonJS', { module: ts.ModuleKind.CommonJS }, undefined],
  ['for Node modules', { module: ts.ModuleKind.NodeNext }, undefined],
  ['where one is set', { moduleResolution: ts.ModuleResolutionKind.Node10 }, ts.ModuleResolutionKind.Node10],
])('sets how imports resolve %s', (_, compilerOptions, expected) => {
  const made = vi.fn(ts.createLanguageService);
  createTypeService({ ts: { ...ts, createLanguageService: made }, libs, compilerOptions }).dispose();
  expect(made.mock.calls[0]?.[0].getCompilationSettings().moduleResolution).toBe(expected);
});

describe('through the worker', () => {
  const channels: MessageChannel[] = [];
  afterEach(() => {
    vi.unstubAllGlobals();
    for (const channel of channels.splice(0)) {
      channel.port1.close();
      channel.port2.close();
    }
  });
  const settle = () => new Promise((resolve) => setTimeout(resolve, 60));
  const worker = () => {
    const channel = new MessageChannel();
    channels.push(channel);
    const registry = ts.createDocumentRegistry(true);
    serve(channel.port2, () => createTypeService({ ts, libs, registry }), {
      createProject: () => createTypeProject({ ts, libs, registry }),
    });
    return connect(channel.port1);
  };

  it('adds files, lists imports and says to look again, fetching nothing', async () => {
    const fetched = vi.fn();
    vi.stubGlobal('fetch', fetched);
    vi.stubGlobal('XMLHttpRequest', fetched);
    const client = worker();
    let stale = 0;
    client.onStale(() => stale++);
    client.update(SOURCE);
    // Asked before the worker is ready, and overtaken by typing: neither loses them.
    const listed = client.imports();
    client.update(`${SOURCE}\n`);
    await expect(listed).resolves.toEqual(['shop']);
    expect(codes(await client.diagnostics())).toEqual([MISSING]);
    const added = client.addFile('node_modules/shop/index.d.ts', TYPES);
    const checked = client.diagnostics();
    await added;
    expect(codes(await checked)).toEqual([MISMATCH]);
    await settle();
    expect(stale).toBe(1);
    // The same text again is nothing new to look at.
    await client.addFile('node_modules/shop/index.d.ts', TYPES);
    await settle();
    expect(stale).toBe(1);
    await expect(client.addFile('shop.d.ts', '')).rejects.toThrow('node_modules');
    expect(fetched).not.toHaveBeenCalled();
    client.dispose();
  });

  it('tells the whole group', async () => {
    const client = worker();
    const main = client.open({ group: 'post', name: 'main.ts' });
    const other = client.open({ group: 'post', name: 'other.ts' });
    await Promise.all([main.ready, other.ready]);
    await settle();
    const heard = { main: 0, other: 0 };
    main.onStale(() => heard.main++);
    other.onStale(() => heard.other++);
    main.update(SOURCE);
    await settle();
    const before = { ...heard };
    await other.addFile('node_modules/shop/index.d.ts', TYPES);
    await settle();
    expect(heard).toEqual({ main: before.main + 1, other: before.other + 1 });
    expect(codes(await main.diagnostics())).toEqual([MISMATCH]);
    client.dispose();
  });
});
