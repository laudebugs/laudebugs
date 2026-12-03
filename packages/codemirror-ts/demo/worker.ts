import ts from 'typescript';
import { collectLibs, createTypeService, serve } from '../src/index.js';

// Fetched once for every document; not awaited here, so that serve is called before any message can be lost.
const libs = fetch('libs.json')
  .then((response) => response.json() as Promise<Record<string, string>>)
  .then((files) => collectLibs(['es2022'], (name) => files[name]));
// One registry, so that the documents parse the libraries once between them.
const registry = ts.createDocumentRegistry(true);

serve(self, async () =>
  createTypeService({
    ts,
    libs: await libs,
    registry,
    globals: 'declare const console: { log(...data: unknown[]): void };',
  }),
);
