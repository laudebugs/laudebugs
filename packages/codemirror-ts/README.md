# @laudebugs/codemirror-ts

TypeScript diagnostics, completions and hover types for one source file held in memory, with no server. It is being built as a TypeScript layer for [CodeMirror 6](https://codemirror.net/).

**An early alpha.** This version has the TypeScript service only. The Web Worker client and the CodeMirror extensions are not in it yet.

## Install

```sh
npm i @laudebugs/codemirror-ts@alpha typescript@6
```

## Use

You supply TypeScript and its library files, so you choose the version and how they load.

```ts
import { collectLibs, createTypeService } from '@laudebugs/codemirror-ts';
import ts from 'typescript';

// readLib returns the text of a file such as lib.es5.d.ts from wherever your application keeps it.
const service = createTypeService({
  ts,
  libs: collectLibs(['es2022'], readLib),
  globals: 'declare const console: { log(...data: unknown[]): void };',
});

service.update("const n: number = 'x';");
service.diagnostics(); // [{ from: 6, to: 7, severity: 'error', code: 2322, message: "Type 'string' is not …" }]
service.completions(6); // { from, to, items: [{ label, kind, sortText }] }; an item replaces from..to
service.hover(6); // { from: 6, to: 7, text: 'const n: number', documentation: '' }
```

For a `.tsx` source, pass `fileName: 'main.tsx'`, set `compilerOptions.jsx`, and declare the elements in `globals`, for example `declare namespace JSX { interface IntrinsicElements { [name: string]: unknown } }` with `jsx: ts.JsxEmit.Preserve`.

Without the `dom` library there is no `document`, `window` or `console`; add `'dom'` to the names, or declare what you need in `globals`. Imports of other packages are reported as unknown modules.

## Licence

MIT.
