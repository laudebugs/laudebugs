import ts from 'typescript';
import { collectLibs, createTypeService, serve } from '../src/index.js';

// serve is called at once, so that no early message is lost; the libraries are fetched inside create.
serve(self, async () => {
  const files = (await (await fetch('libs.json')).json()) as Record<string, string>;
  return createTypeService({
    ts,
    libs: collectLibs(['es2022'], (name) => files[name]),
    globals: 'declare const console: { log(...data: unknown[]): void };',
  });
});
