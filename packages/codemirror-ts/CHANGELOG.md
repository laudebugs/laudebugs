# @laudebugs/codemirror-ts

## 0.2.0

### Minor Changes

- 3a45397: `serve` can hold several documents in one worker (the client still uses one), and `createTypeService` takes a `registry` so that their services parse the libraries once. A completion or hover still waiting in the worker when the source changes now comes back empty. The page and its worker script must speak the same protocol, so update them together.

## 0.1.0

### Minor Changes

- 401b107: The first full release: CodeMirror extensions for suggestions, error underlines and hover types, from `@laudebugs/codemirror-ts/codemirror`, fed by TypeScript in a Web Worker through `serve` and `connect`.
