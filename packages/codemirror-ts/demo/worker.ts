import ts from 'typescript';
import { collectLibs, createTypeProject, createTypeService, serve } from '../src/index.js';

// Fetched once for every document; not awaited here, so that serve is called before any message can be lost.
const libs = fetch('libs.json')
  .then((response) => response.json() as Promise<Record<string, string>>)
  .then((files) => collectLibs(['es2022'], (name) => files[name]));
// One registry, so that the documents parse the libraries once between them.
const registry = ts.createDocumentRegistry(true);

const options = async () => ({
  ts,
  libs: await libs,
  registry,
  globals: 'declare const console: { log(...data: unknown[]): void };',
});

// A project's files in folders, and a package reached through a link, for the groups to import.
const files = new Map([
  ['examples/lib/sum.ts', 'export const sum = (a: number, b: number) => a + b;'],
  ['store/shop/index.d.ts', 'export declare const price: number;'],
]);
const links = new Map([['node_modules/shop', 'store/shop']]);

serve(self, async () => createTypeService(await options()), {
  createProject: async () => createTypeProject({ ...(await options()), files, links }),
});
