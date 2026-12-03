# @laudebugs/codemirror-ts

## 0.13.1

### Patch Changes

- f1a28cf: The README says how to type-check a whole repository: ambient types through `globals`, one project shared by many groups, and fewer suggestions by wrapping the service.

## 0.13.0

### Minor Changes

- 285ba3f: A new `links` option of `createTypeService` and `createTypeProject` maps paths with a `node_modules` part to the paths they lead to, as pnpm's links do, so a linked package resolves its own dependencies from its real folder. The service now always turns `preserveSymlinks` off.

## 0.12.0

### Minor Changes

- 6fa8b39: A source can sit in a folder and import files supplied at relative paths: `files`, `addFile`, `fileName` and the names given to a project or a group now take paths such as `examples/lib/check.ts`. A path with a part beginning with `~` is now refused, under `node_modules/` too. A document at the path of a supplied file starts with its text. `serve` no longer gives a new service an empty source before the page sends one, so a service of your own may be asked questions before its first `update`.

## 0.11.0

### Minor Changes

- f44cd99: Types of packages: give `createTypeService` a `files` map, or call `addFile` on a service or client, with declaration and `package.json` files under `node_modules/`; `imports` lists the packages a source imports. Nothing is fetched. Imports now resolve as a bundler's do. The worker protocol changed, so the page and its worker script must be updated together.

## 0.10.0

### Minor Changes

- d3c3a34: Auto imports: with `typescript(client, { autoImport: true })`, suggestions include what the other files of a group export, and accepting one adds its import. `completions` takes `{ autoImport }` and `details` returns `edits`. The worker protocol changed, so the page and its worker script must be updated together.

## 0.9.0

### Minor Changes

- 88014ad: Documents opened with `client.open({ group, name })` can import each other: give `serve` a `createProject` option that returns `createTypeProject(...)`. When one changes, the editors of the others check again; `client.onStale` says when. The worker protocol changed, so the page and its worker script must be updated together.

## 0.8.0

### Minor Changes

- f911aff: `renderHover` and `renderDetails` options let the application draw the hover and a suggestion's details. If one throws or returns no element, the default is drawn and the error logged.

## 0.7.0

### Minor Changes

- a3cbe6c: Go to definition: Mod-click or F12 selects where a name is defined; for a name defined outside the source, its location is passed to `onDefinition`. Switch it off with `definition: false`. The service and client gain `definition()`. The worker protocol changed, so the page and its worker script must be updated together.

## 0.6.0

### Minor Changes

- 8c5208d: Signature help: while a call is typed, its signature shows with the current parameter marked; switch this off with `signatureHelp: false`. The service and client gain `signatureHelp()`. The worker protocol changed, so the page and its worker script must be updated together.

## 0.5.0

### Minor Changes

- d27a454: The selected suggestion shows its signature, documentation and tags; switch this off with `details: false`. The service and client gain `details()`, and every kind of suggestion has an icon. The worker protocol changed, so the page and its worker script must be updated together.

## 0.4.0

### Minor Changes

- a9b16ba: Twoslash queries: `typescript(client, { twoslash: true })` shows, after each `// ^?` comment, the type of the name above the caret, and the service and client gain `queries()`. The worker protocol changed, so the page and its worker script must be updated together.

## 0.3.0

### Minor Changes

- 61a9691: `client.open()` gives another editor its own document on the same worker, and `typescript(client, options)` can switch off completions, errors and hover. Clients from `connect` have the new type `WorkerClient`; `TypeClient` itself is unchanged.

## 0.2.0

### Minor Changes

- 3a45397: `serve` can hold several documents in one worker (the client still uses one), and `createTypeService` takes a `registry` so that their services parse the libraries once. A completion or hover still waiting in the worker when the source changes now comes back empty. The page and its worker script must speak the same protocol, so update them together.

## 0.1.0

### Minor Changes

- 401b107: The first full release: CodeMirror extensions for suggestions, error underlines and hover types, from `@laudebugs/codemirror-ts/codemirror`, fed by TypeScript in a Web Worker through `serve` and `connect`.
