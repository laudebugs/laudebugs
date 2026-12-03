# codemirror-ts: projects with folders and linked packages

- **Status:** Draft
- **Date:** 2026-12-03
- **Baseline:** `main` at `66b6f40` (`@laudebugs/codemirror-ts` 0.11.0), inspected 2026-12-03
- **Asked for by:** the owner, in [issue #50](https://github.com/laudebugs/laudebugs/issues/50)
- **Builds on:** [codemirror-ts-features](codemirror-ts-features.md), D6 and E9a
- **Todos:** [F1](../todos/ready/F1-files-by-path.md), [F2](../todos/ready/F2-links.md), [F3](../todos/ready/F3-linked-project-check.md)

## 1. Goal

An application can type-check a source that imports its own project's files from folders and resolves packages through links such as pnpm's, with the package's service. We know it works when a types pack built by [buildanagent](https://github.com/laudebugs/buildanagent), whose custom service the issue wants to delete, gives no diagnostics for its examples through `createTypeProject`.

## 2. What the system does today

As of 2026-12-03, in `packages/codemirror-ts/src/service.ts`:

- `fileName`, and each name given to a project's `file()`, must be a bare `.ts` or `.tsx` name.
- `files` and `addFile` accept only paths under `node_modules/`. Those files are not roots: only an import brings one in.
- The language service host has `fileExists` and `readFile` over the held files, and no `realpath`.
- `compilerOptions.types` is forced to `[]`.

Observed with the published 0.11.0 on 2026-12-03: `import "./lib/check.ts"` is unresolved; `fileName: "examples/a.ts"` is refused; `compilerOptions: { types: ["node"] }` has no effect; `globals: '/// <reference types="node" />'` does bring in a supplied `@types/node`.

### What buildanagent holds

Its types pack ([source-pack.ts](https://github.com/laudebugs/buildanagent/blob/main/apps/manual/src/playground/source-pack.ts)) is file text by absolute virtual path, a map from each linked path to its real path, and compiler options. Built on 2026-12-03 from a local checkout at `cd472f0f` for 7 of the examples in `packages/harness/examples`: 594 files, 6.6 million characters, 71 library files, 2 JSON files besides `package.json`, and 31 links, each from a file to a file. The options set `allowImportingTsExtensions`, `resolveJsonModule`, `customConditions`, `typeRoots` and `types: ["node"]`.

A throwaway script gave TypeScript 6.0.3 that pack through a host shaped as D1 to D5 describe (libraries as roots, `noLib`, `types: []`):

| Host | Errors in the 7 examples |
|---|---|
| Links followed | 0 |
| Links followed, `globals` referencing `@types/node` | 0 |
| Links ignored | 11 |

## 3. What others do

- `@typescript/vfs`, which buildanagent uses, gives a `System` whose `realpath`, `fileExists` and `readFile` the application can replace ([ts-worker.ts](https://github.com/laudebugs/buildanagent/blob/main/apps/manual/src/playground/editor/ts-worker.ts), read 2026-12-03).
- TypeScript asks its host's `realpath` for a resolved file under `node_modules` unless `preserveSymlinks` is set, and then reads the real path (observed in the script above).

## 4. Decisions

- **D1. Files by path, not a file system from the application.** The issue offers both. A pack is already a map of files and links; with files, the service knows when anything changes, so its caches and a shared registry stay right. With the application's `readFile` it would not (opinion).
- **D2. A path is relative**, with `/` between parts: no empty part, `.`, `..`, backslash or leading `/`. `files` and `addFile` take any such path, whatever its extension. A path may not be that of a library or of the globals.
- **D3. `links`**, an option of `createTypeService` and `createTypeProject`, maps a path to the real path it stands for. It covers that path and everything under it, so a linked folder needs one entry; the longest match wins, and a result is followed again. Links that lead in a circle are refused when the service is made. The real path is the one `files` holds, and the one diagnostics and definitions name.
- **D4. Sources in folders.** `fileName` and `file()` take a D2 path ending in `.ts` or `.tsx` that is not a declaration file and not under a link. Documents import each other as TypeScript resolves paths. A document may take the path of a supplied file: it starts with that text, its own text then stands in for it, to other files too, and disposing of it puts the supplied text back. An `addFile` for that path meanwhile changes only what will be put back.
- **D5. Ambient types need no new option.** `compilerOptions.types` stays forced; `globals` brings declarations in with `/// <reference types="…" />` or `/// <reference path="…" />`. The README says so.
- **D6. Documents that should share parsed files go in one group.** A project parses each file once. Services apart do not share supplied files, even with one registry, and this plan does not change that.
- **D7. Choosing which completions to show stays the application's.** It can wrap the service its project returns.
- **D8. Everything is additive.** The worker's messages do not change, so the protocol number stays at 9. Each todo that changes the package carries a `minor` changeset, so merging it publishes a release.

## 5. Order of work

| Todo | What | Depends on |
|---|---|---|
| F1 | Files by path; sources in folders (D2, D4) | none |
| F2 | Links (D3) | F1 |
| F3 | The guide, a check with linked folders in a real browser, and the buildanagent pack (D5 to D7) | F2 |

## 6. Risks and open questions

- Compiler options that hold paths, such as `paths` or `typeRoots`, are not rewritten. With a shared registry each service keeps its files in a folder of its own, so an absolute path in an option would miss. `typeRoots` does nothing while `types` is empty.
- A pack of this size has not been timed in a browser. F3 measures it.
- Documents of one group are checked again when any of them changes, whether or not they import it.
- Deleting buildanagent's `type-service.ts` is a change to that repository, outside this plan.
