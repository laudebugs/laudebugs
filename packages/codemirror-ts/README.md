# @laudebugs/codemirror-ts

Suggestions, signature help, go to definition, error underlines and types on hover for a TypeScript editor built on [CodeMirror 6](https://codemirror.net/), with TypeScript running in a Web Worker and no server. The service underneath also works without CodeMirror.

## Install

```sh
npm i @laudebugs/codemirror-ts typescript@6 @codemirror/state @codemirror/view @codemirror/autocomplete @codemirror/lint @codemirror/lang-javascript
```

TypeScript is large: bundled and minified it was about 1 MB gzipped, plus about 50 KB for the ES2022 library files (measured with esbuild on the demo). Load the editor only when someone is going to type.

## In CodeMirror

Start TypeScript in a worker and give the editor the extensions.

```ts
// types.worker.ts
import { collectLibs, createTypeService, serve } from '@laudebugs/codemirror-ts';
import ts from 'typescript';

serve(self, async () => {
  // libs.json maps file names, such as lib.es5.d.ts, to their text. See below.
  const files: Record<string, string> = await (await fetch('/libs.json')).json();
  return createTypeService({ ts, libs: collectLibs(['es2022'], (name) => files[name]) });
});
```

A browser cannot read TypeScript's library files from `node_modules`, so write them into a file when you build:

```js
// build-libs.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { collectLibs } from '@laudebugs/codemirror-ts';

const dir = dirname(createRequire(import.meta.url).resolve('typescript'));
const libs = collectLibs(['es2022'], (name) => readFileSync(join(dir, name), 'utf8'));
mkdirSync('public', { recursive: true });
writeFileSync('public/libs.json', JSON.stringify(Object.fromEntries(libs)));
```

```ts
// In the page
import { connect } from '@laudebugs/codemirror-ts';
import { typescript } from '@laudebugs/codemirror-ts/codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { EditorView } from '@codemirror/view';

const worker = new Worker(new URL('./types.worker.ts', import.meta.url), { type: 'module' });
const client = connect(worker);
// For a second editor on the same worker: const another = client.open();
// The editor shows no message of its own if TypeScript cannot start.
client.ready.catch((error) => console.error(error));

const view = new EditorView({
  parent: document.querySelector('#editor') as HTMLElement,
  extensions: [javascript({ typescript: true }), typescript(client)],
});

// When the editor goes away:
view.destroy();
client.dispose();
worker.terminate(); // once no editor needs it
```

- **One client per editor, one worker for the page.** A client speaks of one source, so a second editor on it gets no answers; `client.open()` makes another on the same worker.
- Dispose of an opened client when its editor goes. Disposing the client `connect` returned ends them all.
- The selected suggestion shows its signature, documentation and tags beside the list, asked for only then.
- While a call is typed, its signature shows above the line (below, where there is no room) with the current parameter marked. `(`, `,` or Mod-Shift-Space opens it. It closes on Escape, on leaving the call, on moving into the `{ }` body of a function passed to it, and when the editor loses focus, a click on the hint included.
- Cmd-click on a Mac or Ctrl-click elsewhere, or F12, on a name selects where the source defines it. For a name defined in a library, the globals, a supplied package file or another file of the group, the editor stays put and calls `onDefinition({ file, here, from, to })`, if given; nothing is opened.
- Switch features off with `typescript(client, { completions: false, definition: false, details: false, errors: false, hover: false, signatureHelp: false })`, any of them.
- `renderHover` and `renderDetails` draw the hover and a suggestion's details your way. Each is given the answer and returns an element; if it throws or returns something else, the default is drawn and the error logged. `documentation` and tags come from comments anyone may have written, so insert what you are given with `textContent`, not `innerHTML`:

  ```ts
  typescript(client, {
    renderHover: ({ text, documentation }) => {
      const box = document.createElement('div');
      box.textContent = documentation ? `${text}: ${documentation}` : text;
      return box;
    },
  });
  ```
- `typescript(client, { twoslash: true })` shows, after each line comment of the form `//  ^?`, the type of the name above the caret. The comment needs a line of its own.
- The language extension is yours: `typescript(client)` adds suggestions, signature help, go to definition, errors and hover, not highlighting.
- Its suggestions replace other completion sources.
- A suggestion list is asked for once per word; further letters filter it.
- Errors are checked, and queries answered, after typing pauses for 300 ms; set `errorDelayMs` to change that.
- Escape closes a list that is showing, without the key press reaching the page around the editor.

To try it: clone the repository, run `pnpm install`, then `pnpm --filter @laudebugs/codemirror-ts demo`. `check:browser` drives that demo in headless Chrome, and `bench:browser` prints its timings and memory.

## The service by itself

You supply TypeScript and its library files, so you choose the version and how they load.

```ts
import { collectLibs, createTypeService } from '@laudebugs/codemirror-ts';
import ts from 'typescript';

// readLib returns the text of a file such as lib.es5.d.ts, for example with readFileSync in Node.
const service = createTypeService({
  ts,
  libs: collectLibs(['es2022'], readLib),
  globals: 'declare const console: { log(...data: unknown[]): void };',
});

service.update("const n: number = 'x';");
service.diagnostics(); // [{ from: 6, to: 7, severity: 'error', code: 2322, message: "Type 'string' is not …" }]
service.completions(22); // at the end: { from: 22, to: 22, items: [{ label, kind, sortText }, …] }; an item replaces from..to
service.hover(6); // { from: 6, to: 7, text: 'const n: number', documentation: '' }
service.update('const n = 1;\nn.');
service.details(15, { label: 'toFixed' }); // { signature: '(method) Number.toFixed(…): string', documentation, tags }
service.update('const n = 1;\n//    ^?');
service.queries(); // [{ at: 21, text: 'const n: 1' }]; at is where the comment's line ends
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

Without the `dom` library there is no `document`, `window` or `console`; add `'dom'` to the names, or declare what you need in `globals`. Imports of other packages are reported as unknown modules until you supply their types (see Types of packages).

## Several editors on one worker

`serve` calls `create` once for each document outside a group, and each service sees only its own source, globals and supplied files. Give them one registry, and those with the same `target`, `module` and `jsx` options parse each library once between them. Fetch the libraries once, outside `create`, without awaiting before `serve`:

```ts
const libs = fetch('/libs.json')
  .then((response) => response.json())
  .then((files) => collectLibs(['es2022'], (name) => files[name]));
const registry = ts.createDocumentRegistry(true);
serve(self, async () => createTypeService({ ts, libs: await libs, registry }));
```

Documents opened this way cannot import one another; see below.

**Start the worker early.** Readers wait mostly for TypeScript to download, so call `new Worker` and `connect`, together, before an editor is needed: when the page is idle, or when an editor comes near the screen.

## Documents that import each other

Documents are apart unless opened into a group. Those of one group are files of one project, and import each other by name:

```ts
// In the worker
import { createTypeProject, createTypeService, serve } from '@laudebugs/codemirror-ts';

serve(self, async () => createTypeService(await options()), {
  createProject: async () => createTypeProject(await options()),
});
```

```ts
// In the page
const prices = client.open({ group: 'post-1', name: 'prices.ts' });
const main = client.open({ group: 'post-1', name: 'main.ts' }); // import { price } from './prices';
```

Here `options` is your function returning what `createTypeService` takes. Give each editor its own client, as for any other; the client `connect` returned is in no group. When one document changes, opens or closes, the editors of the others in its group check their errors and answer their `// ^?` comments again after `errorDelayMs`. Without CodeMirror, `client.onStale(listener)` says when. A name is a relative path, such as `main.ts` or `examples/a.ts`. Only one document of a group can have a given name, ignoring case; a second is refused. `declare global` reaches the group and no further. Go to definition on an imported name calls `onDefinition` with the other file's name.

With `typescript(client, { autoImport: true })`, suggestions also include what the other files of the group export, and what supplied packages already imported export, each shown with its module. Accepting one inserts the name and its import as one change, so one undo removes both. If the text changes in the moment before the worker says what to import, only the name goes in, or nothing if you are no longer typing that word. It is off unless switched on. With the service itself, ask `completions(position, { autoImport: true })`; `details` of such an entry returns `edits`.

Without a worker, `createTypeProject(options).file('prices.ts')` returns a service for that file; disposing of it removes the file.

## Files and folders

A source can sit in a folder and import files you supply, each at a relative path with `/` between its parts. The service refuses a path that has a leading `/`, a backslash, or a part that is empty, `.`, `..` or begins with `~`; a library's path or `globals.d.ts`; and a path that differs only in case from an open document's.

```ts
const service = createTypeService({
  ts,
  libs,
  fileName: 'examples/a.ts',
  compilerOptions: { allowImportingTsExtensions: true }, // to write `./lib/check.ts` in full
  files: new Map([['examples/lib/check.ts', 'export const check = (n: number) => n > 0;']]),
});
service.update("import { check } from './lib/check.ts';\ncheck(1);");
service.diagnostics(); // []
```

`addFile` adds or replaces a file later. A supplied file is read only where something imports it, and its own errors are not reported.

A document, or `fileName`, may take the path of a supplied `.ts` or `.tsx` file. The document starts with that file's text, and the other files of its project see its edits. Once it is disposed of, they see the supplied text again. Calling `addFile` for that path in the meantime changes only the text they will see then. Through a worker, such a document holds the supplied text only until the page sends a source. A CodeMirror editor sends its own text as soon as it is made, so give the editor the supplied text if that is what it should show.

## Links

Where packages are reached through links, as pnpm lays them out, supply each file once, at its real path, and say what is linked:

```ts
const store = 'node_modules/.pnpm/shop@1.0.0/node_modules/shop';
const service = createTypeService({
  ts,
  libs,
  files: new Map([[`${store}/index.d.ts`, 'export declare const price: number;']]),
  links: new Map([['node_modules/shop', store]]),
});
service.update("import { price } from 'shop';\nprice;");
service.diagnostics(); // []
```

- A linked path must have a `node_modules` part, because only there does TypeScript ask where a link leads. The service turns `preserveSymlinks` off, so setting it changes nothing.
- A link covers its path and everything under it. Where links overlap, the longest path wins, and the path it leads to is looked up in the links again.
- A file supplied only under a link counts as being at the real path. A pack of a linked folder, for example, may hold the folder's `package.json` only at the linked path. Where both paths hold a file, each is read at its own path: the linked `package.json` chooses a package's entry, and the module then loads from the real path. Of copies supplied under several links to one path, the one supplied last answers there.
- A linked package finds its own dependencies from its real folder, and `definition` returns real paths.
- A document cannot be under a link. `createTypeService` and `createTypeProject` throw for a link that leads back to itself, starts a chain of more than 40 links, or ends at a library or `globals.d.ts`.

## A whole project

To type-check the sources of a repository, such as examples that import its own packages, supply its files at their paths, and its links as `links`, and open each source in one project.

**Ambient types.** `compilerOptions.types` is always empty, so bring declarations such as Node's in through `globals`. Write `/// <reference types="node" />` for types supplied at `node_modules/@types/node`, and `/// <reference path="…" />` with the real path for types anywhere else:

```ts
const types = 'repo/node_modules/@types/node/index.d.ts';
const project = createTypeProject({
  ts,
  libs,
  files: new Map([
    [types, 'declare const process: { env: Record<string, string | undefined> };'],
    ['repo/examples/a.ts', 'export const home = process.env.HOME;'],
  ]),
  globals: `/// <reference path="${types}" />`,
});
project.file('repo/examples/a.ts').diagnostics(); // []
```

**One project.** A project parses each supplied file once. Separate services each parse their own copy of the supplied files, even with one registry. Where your page opens sources in many groups, `createProject` can still give them all one project:

```ts
const shared = createTypeProject(await options()); // `options` is your function, as above

serve(self, async () => createTypeService(await options()), {
  // The page names each document by its source's path; serve disposes of each one's service when it closes.
  createProject: () => ({ file: (name) => shared.file(name), dispose() {} }),
});
```

A name can then be open once on the whole page. All the groups are then files of one project: a document can import one in another group, is offered its exports as suggestions to import, and sees its `declare global`. Documents of one group are told when another of them changes, opens, closes or adds a file; documents of other groups are not told. Open documents that import each other into one group.

**Fewer suggestions.** To choose what is offered, wrap the service. Each completion has TypeScript's sort key, `sortText`: names the source declares or imports, and members of a value, sort before `'15'`; globals and keywords are `'15'`; suggestions to import sort after it and have a `source`. A deprecated name's key begins with `z`. The wrapper below keeps all but globals and keywords:

```ts
const near = <S extends TypeService>(view: S): S => ({
  ...view,
  completions(position, options) {
    const found = view.completions(position, options);
    return {
      ...found,
      items: found.items.filter((item) => item.sortText.replace(/^z/, '') < '15' || item.source !== undefined),
    };
  },
});

// In `createProject` above: file: (name) => near(shared.file(name))
```

## Types of packages

An import of a package is an error until the service has the package's types. Nothing is fetched: your application supplies the files, as declaration files and `package.json` files at paths under `node_modules/`.

```ts
// With the worker's service, from the start
createTypeService({
  ts,
  libs,
  files: new Map([['node_modules/shop/index.d.ts', 'export declare const price: number;']]),
});

// Or later, from the page
const used = await client.imports(); // every package the source imports, typed or not, such as ['shop']
for (const name of used) await client.addFile(`node_modules/${name}/index.d.ts`, await typesOf(name));
```

Here `typesOf` is yours. Editors check again after `errorDelayMs` once a file is added; without CodeMirror, `client.onStale` says when. Imports resolve as a bundler resolves them, reading a package's `package.json` and falling back to `@types`. A file added to one document serves that document, or its whole group. Documents outside a group each keep, and parse, their own copy. `imports` gives the package of `shop/sub` as `shop`, and leaves out `node:` names, which adding a package for the name does not answer; declare those through `globals`. If you set `compilerOptions.module` to something other than ES modules or `Preserve`, set `moduleResolution` to suit.

## The worker and its client

TypeScript is large and its first answers are slow, so run it off the main thread. `serve` and `connect` can be used without CodeMirror: the client has `update`, `diagnostics`, `completions`, `details`, `signatureHelp`, `definition`, `hover`, `queries`, `addFile`, `imports`, `onStale`, `ready` and `dispose`; the one `connect` returns, and those opened from it, also have `open`.

Call `serve` while the worker script first runs, with no `await` before it, or early messages are lost. `create` may return a promise, for libraries that are fetched.

- The first document's service is warmed up before the first client's `ready` resolves.
- A service is given no source before the page sends one, so a service of your own may be asked questions before its first `update`.
- `addFile` and `imports` requests are served before everything else, and typing does not cancel them.
- Questions about a position (completions, hovers, details, signature help and definitions) are answered before a waiting error check or queries request, but at most four before those get their turn.
- A question about a position still waiting when the source changes comes back empty, since its position no longer means anything.
- The page and the worker script must speak the same protocol, as the same version does; the client refuses another.
- Only one error check and one queries request per document wait at a time; further requests join them and get their answer, about that document's newest source. Compare your text with what it was when you asked, and drop an answer that is out of date.
- If the worker does not report ready within `readyTimeoutMs` (two minutes unless set, downloads included), the first service fails to start, or the worker raises an error before it is ready, every request rejects: dispose of the client and connect to a new worker. A later document that fails to start, or whose service fails to take an update, rejects only its own requests: dispose of that client and `open()` another. If the first document's service fails to take an update, replace the worker.

## Licence

MIT.
