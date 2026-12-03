# @laudebugs/codemirror-ts

Suggestions, error underlines and types on hover for a TypeScript editor built on [CodeMirror 6](https://codemirror.net/), with TypeScript running in a Web Worker and no server. The service underneath also works without CodeMirror.

## Install

```sh
npm i @laudebugs/codemirror-ts typescript@6 @codemirror/state @codemirror/view @codemirror/autocomplete @codemirror/lint
```

TypeScript is large: bundled and minified it was about 1 MB gzipped, plus about 50 KB for the ES2022 library files (measured with esbuild on the demo). Load the editor only when someone is going to type.

## In CodeMirror

Start TypeScript in a worker and give the editor the extensions.

```ts
// types.worker.ts
import { collectLibs, createTypeService, serve } from '@laudebugs/codemirror-ts';
import ts from 'typescript';

// readLib returns the text of a file such as lib.es5.d.ts from wherever your application keeps it.
serve(self, () => createTypeService({ ts, libs: collectLibs(['es2022'], readLib) }));
```

```ts
// In the page
import { connect } from '@laudebugs/codemirror-ts';
import { typescript } from '@laudebugs/codemirror-ts/codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { EditorView } from '@codemirror/view';

const worker = new Worker(new URL('./types.worker.ts', import.meta.url), { type: 'module' });
const client = connect(worker);

const view = new EditorView({
  parent: document.querySelector('#editor') as HTMLElement,
  extensions: [javascript({ typescript: true }), typescript(client)],
});

// When the editor goes away:
view.destroy();
client.dispose();
worker.terminate();
```

- The language extension is yours: `typescript(client)` adds suggestions, errors and hover, not highlighting.
- Its suggestions replace other completion sources.
- A suggestion list is asked for once per word; further letters filter it.
- Errors are checked after typing pauses for 300 ms; set `errorDelayMs` to change that.
- Escape closes an open list without the key press reaching the page around the editor.

To try it: clone the repository, run `pnpm install`, then `pnpm --filter @laudebugs/codemirror-ts demo`.

## The service by itself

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

## The worker and its client

TypeScript is large and its first answers are slow, so run it off the main thread. `serve` and `connect` can be used without CodeMirror: the client has `update`, `diagnostics`, `completions`, `hover`, `ready` and `dispose`.

Call `serve` while the worker script first runs, with no `await` before it, or early messages are lost. `create` may return a promise, for libraries that are fetched.

- The service is warmed up before the client's `ready` resolves.
- Completions and hovers are answered before a waiting error check.
- Only one error check waits at a time; further requests join it and get its answer, about the newest source. Compare your text with what it was when you asked, and drop an answer that is out of date.
- If the worker does not report ready within `readyTimeoutMs` (two minutes unless set, downloads included), every request rejects. Every request also rejects if the service fails to start or to take an update, or the worker raises an error before it is ready. Dispose of that client and connect to a new worker.

## Licence

MIT.
