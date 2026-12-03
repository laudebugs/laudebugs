# The adapter that was run

Throwaway code, kept as a starting point. It is not built or tested by this repository; it type-checked with `strict` when it was run. It assumes one document in each group, as buildanagent opens its examples.

```ts
// A throwaway stand-in for buildanagent's ts-worker.ts and type-service.ts, built on the package's own service.
import { createTypeProject, type FullTypeProject, type FullTypeService, serve, type TypeService } from '@laudebugs/codemirror-ts';
import ts from 'typescript';

interface TypesPack {
  files: Record<string, string>;
  realpaths: Record<string, string>;
  options: ts.CompilerOptions;
}

const BUILT_INS = new Set('Array Date Error JSON Map Math Number Object Promise RegExp Set String Symbol fetch'.split(' '));
const relative = (path: string) => path.replace(/^\//, '');
const NODE_TYPES = /\.pnpm\/@types\+node@[^/]+\/node_modules\/@types\/node\/index\.d\.ts$/;

async function load(url: string): Promise<FullTypeProject> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`the types pack did not load: ${response.status}`);
  const pack = (await response.json()) as TypesPack;
  const all = Object.entries(pack.files).map(([path, text]) => [relative(path), text] as const);
  const library = ([path]: readonly [string, string]) => /^lib\..*\.d\.ts$/.test(path);
  const files = new Map(all.filter((entry) => !library(entry)));
  const { lib, types, typeRoots, noEmit, ...compilerOptions } = pack.options;
  const node = [...files.keys()].find((path) => NODE_TYPES.test(path));
  return createTypeProject({
    ts,
    libs: new Map(all.filter(library)),
    files,
    links: new Map(Object.entries(pack.realpaths).map(([from, to]) => [relative(from), relative(to)])),
    compilerOptions,
    globals: `/// <reference path="${node}" />`,
  });
}

const project = load(self.name);
project.catch(() => {});

const idle: TypeService = {
  update() {},
  diagnostics: () => [],
  completions: (position) => ({ from: position, to: position, items: [] }),
  hover: () => null,
  dispose() {},
};

serve(
  self,
  async () => {
    await project;
    return idle;
  },
  {
    // One project for every example, so that the pack is parsed once; a group is still one example, as the editor asks.
    createProject: async (path) => {
      const view = (await project).file(relative(path));
      const shown: FullTypeService = {
        ...view,
        completions(position, options) {
          const found = view.completions(position, options);
          return { ...found, items: found.items.filter((item) => item.sortText < '15' || BUILT_INS.has(item.label)) };
        },
      };
      return { file: () => shown, dispose: () => view.dispose() };
    },
  },
);
```
