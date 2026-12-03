# A TypeScript layer for CodeMirror

- **Status:** Done
- **Date:** 2026-12-02
- **Baseline:** `main` at `5346ad2`, inspected 2026-12-02
- **Asked for by:** the owner
- **Builds on:** [adopt-scaffold](adopt-scaffold.md), [publishing](publishing.md)
- **Todos:** [C1](../todos/done/C1-codemirror-ts-service.md), [C2](../todos/done/C2-codemirror-ts-worker.md), [C3](../todos/done/C3-codemirror-ts-extensions.md)

## 1. Goal

A package, `packages/codemirror-ts`, that gives a CodeMirror 6 editor TypeScript suggestions, error underlines and type hints while the reader types, with TypeScript running in a Web Worker. The first user is the editable code on blog.laudebugs.me. We know it works when a demo page in a real browser shows all three on an edited example.

## 2. What exists today

As of 2026-12-02: this workspace holds `packages/types`, releases go through Changesets, and CI runs on Windows. npm has the owner's placeholder `@laudebugs/codemirror-ts@0.0.0-bootstrap.0`, with a trusted publisher set up that day. The blog has a CodeMirror 6 editor with line numbers and highlighting, and no type information.

A spike on 2026-12-02 (throwaway code, TypeScript 6.0.3, Node 24) built a language service over files held in a `Map`: it reported a syntax error and a type error, completed a property, and gave a hover type. The first check took about 100 ms with the 57 ES2022 library files. Bundled and minified for the browser with esbuild it was 3.6 MB, 1.0 MB gzipped. Those library files are about 50 KB gzipped; `lib.dom.d.ts` alone is about 360 KB. Nothing in the spike ran in a browser.

## 3. What others do

Read on 2026-12-02.

- [`@valtown/codemirror-ts`](https://github.com/val-town/codemirror-ts) (ISC) offers these features. Its repository is archived and its notice says Val Town moved to a language server.
- [`vtlsp`](https://github.com/val-town/vtlsp), the successor, runs the Deno language server and talks to it over the Language Server Protocol, so it needs a server. The blog is static files.
- [`@typescript/vfs`](https://www.npmjs.com/package/@typescript/vfs) (MIT) provides an in-memory TypeScript environment. In the spike its browser bundle failed under esbuild on a `require` of Node's `path`.

## 4. Decisions

- **D1. Write our own layer** rather than depend on an archived package.
- **D2. Our own `LanguageServiceHost` over a `Map`**, without `@typescript/vfs`. The spike's host was about 20 lines and bundled cleanly.
- **D3. The host application supplies the type libraries and compiler options.** The package ships no `lib.*.d.ts` and assumes no DOM. A helper follows `<reference lib>` directives from a name such as `es2022`, given a way to read a file.
- **D4. Three layers with plain data between them:** a synchronous service; a worker protocol of plain messages, with no RPC library; and CodeMirror extensions that talk only to an asynchronous client. Each is testable without a browser.
- **D5. `typescript` and the `@codemirror/*` packages are peer dependencies**, so a page never carries two copies.
- **D6. One file at a time, no imports of other packages.** Fetching types for third-party imports is out of scope.
- **D7. Published as `@laudebugs/codemirror-ts`** through the workspace's release workflow, as the owner chose on 2026-12-02 after first saying not to publish.
- **D8. Versions.** C1 adds the package at `0.1.0-alpha.0` with no changeset, which publishes it to the `alpha` dist-tag. C2 adds no changeset. C3 adds a `minor` changeset, which turns `0.1.0-alpha.0` into `0.1.0` on `latest`.
- **D9. The CodeMirror extensions have their own entry**, `./codemirror`, so that the service and the worker do not pull in CodeMirror.

## 5. Order of work

| Todo | What | Depends on |
|---|---|---|
| [C1](../todos/done/C1-codemirror-ts-service.md) | The service and the library helper | P1 |
| [C2](../todos/done/C2-codemirror-ts-worker.md) | The worker protocol and client | C1 |
| [C3](../todos/done/C3-codemirror-ts-extensions.md) | The CodeMirror extensions and a browser check | C2 |

## 6. Risks and open questions

- The blog can depend on the published package. Its rule that a dependency be a week old applies, so it can take `0.1.0` from 2026-12-10 (UTC).
- Without the DOM library there are no suggestions for browser APIs. The blog's choice, not the package's.
- The size was measured with esbuild, not with the blog's bundler.

## 7. Outcome

2026-12-03 (UTC). `@laudebugs/codemirror-ts` 0.1.0 is `latest` on npm, with provenance, released by the workflow from the `C3` changeset. We installed it from npm into an empty folder; a small app bundled with esbuild then passed ten checks in headless Chrome, among them: an error was underlined and then cleared; suggestions after a dot filtered with no further request; Escape closed the list; hover showed a type; `/` opened no list; the console showed no errors. It was ready in about 500 ms, served locally. Not checked: phones, screen readers, Firefox, Safari. The blog does not use the package yet.
