# @laudebugs/codemirror-ts

TypeScript diagnostics, completions and hover types for one source file held in memory, with no server. It is being built as a TypeScript layer for [CodeMirror 6](https://codemirror.net/).

**An early alpha.** `0.1.0-alpha.0` on npm has the TypeScript service only. The Web Worker client described below comes with the next release; the CodeMirror extensions are not written yet.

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
service.completions(22); // at the end: { from: 22, to: 22, items: [{ label, kind, sortText }, …] }; an item replaces from..to
service.hover(6); // { from: 6, to: 7, text: 'const n: number', documentation: '' }
```

For a `.tsx` source, set a `.tsx` file name and `compilerOptions.jsx`, and declare the elements in `globals`:

```ts
createTypeService({
  ts,
  libs,
  globals: 'declare namespace JSX { interface IntrinsicElements { [name: string]: unknown } }',
  fileName: 'main.tsx',
  compilerOptions: { jsx: ts.JsxEmit.Preserve },
});
```

Without the `dom` library there is no `document`, `window` or `console`; add `'dom'` to the names, or declare what you need in `globals`. Imports of other packages are reported as unknown modules.

## In a Web Worker

TypeScript is large and its first answers are slow, so run it off the main thread.

```ts
// types.worker.ts
import { collectLibs, createTypeService, serve } from '@laudebugs/codemirror-ts';
import ts from 'typescript';

serve(self, () => createTypeService({ ts, libs: collectLibs(['es2022'], readLib) }));
```

```ts
// In the page
import { connect } from '@laudebugs/codemirror-ts';

const worker = new Worker(new URL('./types.worker.ts', import.meta.url), { type: 'module' });
const client = connect(worker);
client.update('const n: number = 1;\nn.');
const { items } = await client.completions(23);

client.dispose();
worker.terminate();
```

Call `serve` while the worker script first runs, with no `await` before it, or early messages are lost. `create` may return a promise, for libraries that are fetched.

- The service is warmed up before the client's `ready` resolves.
- Completions and hovers are answered before a waiting error check.
- Only one error check waits at a time; further requests join it and get its answer, about the newest source. Compare your text with what it was when you asked, and drop an answer that is out of date.
- If the worker does not report ready within `readyTimeoutMs` (two minutes unless set, downloads included), every request rejects. Every request also rejects if the service fails to start or to take an update, or the worker raises an error before it is ready. Dispose of that client and connect to a new worker.

## Licence

MIT.
