# codemirror-ts: projects with folders and linked packages

- **Status:** Done
- **Date:** 2026-12-03
- **Baseline:** `main` at `66b6f40` (`@laudebugs/codemirror-ts` 0.11.0), inspected 2026-12-03
- **Asked for by:** the owner, in [issue #50](https://github.com/laudebugs/laudebugs/issues/50)
- **Builds on:** [codemirror-ts-features](codemirror-ts-features.md), D6 and E9a
- **Todos:** [F1](../todos/done/F1-files-by-path.md), [F2](../todos/done/F2-links.md), [F3](../todos/done/F3-linked-project-check.md)

## 1. Goal

An application can type-check a source that imports its own project's files from folders and resolves packages through links such as pnpm's, with the package's service. [buildanagent](https://github.com/laudebugs/buildanagent)'s custom service, which the issue wants to delete, then becomes a small adapter. We know it works when every TypeScript source in a types pack built from buildanagent, opened as a document of one `createTypeProject`, has no diagnostics.

## 2. What the system does today

As of 2026-12-03, in `packages/codemirror-ts/src/service.ts`:

- `fileName`, and each name given to a project's `file()`, must be a bare `.ts` or `.tsx` name.
- `files` and `addFile` accept only paths under `node_modules/`. Those files are not roots: only an import brings one in.
- The language service host has `fileExists` and `readFile` over the held files, and no `realpath`.
- `compilerOptions.types` is forced to `[]`.

Observed with the published 0.11.0 on 2026-12-03: `import "./lib/check.ts"` is unresolved; `fileName: "examples/a.ts"` is refused; `compilerOptions: { types: ["node"] }` has no effect; `globals: '/// <reference types="node" />'` does bring in a `@types/node` supplied at `node_modules/@types/node`.

### What buildanagent holds

Its types pack ([source-pack.ts](https://github.com/laudebugs/buildanagent/blob/main/apps/manual/src/playground/source-pack.ts)) is file text by absolute virtual path, a map from each linked path to its real path, and compiler options. Built on 2026-12-03 from a local checkout at `cd472f0f` for 7 examples of `packages/harness/examples`: 594 files, 6.6 million characters, 71 library files, 2 JSON files besides `package.json`, and 31 links. Most link a file to a file; the links of `@buildanagent/agent-safety` and `@types/node` are of folders, and those packages' `package.json` files are held only at the linked path. The options set `allowImportingTsExtensions`, `resolveJsonModule`, `customConditions`, `typeRoots` and `types: ["node"]`.

Throwaway scripts gave TypeScript 6.0.3 that pack through a host shaped as below (libraries as roots, `noLib`, `types: []`, `globals` referencing `@types/node` by its real path), with the 226 TypeScript sources under its `packages/` that are not declarations as roots:

| Host | Diagnostics in those sources |
|---|---|
| A supplied file used where one is asked for, otherwise links followed | 0 |
| Every path under a link redirected to its target | 8 |
| Links ignored | 279 |

The 7 examples alone showed no diagnostics even with a package lost, so they cannot tell a working setup from a broken one.

## 3. What others do

- `@typescript/vfs`, which buildanagent uses, gives a `System` whose `realpath`, `fileExists` and `readFile` the application can replace. buildanagent's tries the path asked for, then the real one ([ts-worker.ts](https://github.com/laudebugs/buildanagent/blob/main/apps/manual/src/playground/editor/ts-worker.ts), read 2026-12-03).
- TypeScript asks its host's `realpath` for modules it resolves under `node_modules`, not for relative imports elsewhere, and not when `preserveSymlinks` is set (observed in prototypes, 2026-12-03).

## 4. Decisions

- **D1. Files by path, not a file system from the application.** The issue offers both. A pack is already a map of files and links, and with files the service knows when anything changes (opinion: the simpler way to keep its caches right).
- **D2. A path is relative**, with `/` between parts: no empty part, `.`, `..`, backslash or leading `/`, and no part beginning with `~`, which the service keeps for itself. `files` and `addFile` take any such path, whatever its extension, except a library's or the globals'. Supplied paths are told apart by case.
- **D3. `links`**, an option of `createTypeService` and `createTypeProject`, maps a linked path to its target.
  - A linked path has a `node_modules` part, because only there does TypeScript ask for the real path; elsewhere one file would be loaded twice. `preserveSymlinks` is forced off for the same reason.
  - A link covers its path and everything under it. Where links overlap, the longest path wins, and the path it leads to is looked up in the links again.
  - A file supplied at the path asked for is read there, even under a link. Reading follows links only where there is none.
  - The real path of a path is always where its links lead. A file supplied only under a link counts as being there, so that each module is loaded once.
  - A link whose target leads back through the same link is refused when the service is made, and following stops after a fixed number of steps in any case.
- **D4. Sources in folders.** `fileName` and `file()` take a D2 path ending in `.ts` or `.tsx` that is not a declaration file and not under a link. Documents import each other as TypeScript resolves paths. A document's path may not differ only in case from a library, the globals, another document or a supplied file.
- **D5. A document over a supplied file.** A document may take the path of a supplied file. It starts with the supplied text and is a root. Its edits are what other files see, and disposing of it puts the supplied text back. An `addFile` for that path meanwhile changes only what will be put back. Through `serve`, a document that has received no source yet is not emptied.
- **D6. Ambient types need no new option.** `compilerOptions.types` stays forced to `[]`; `globals` brings declarations in with `/// <reference types="…" />`, for types at `node_modules/@types`, or `/// <reference path="…" />` naming the real path, for types elsewhere. The README says so.
- **D7. Documents that should share parsed files go in one group.** A project parses each file once. Services apart do not share supplied files, even with one registry, and this plan does not change that.
- **D8. Choosing which completions to show stays the application's.** It can wrap the service its project returns.
- **D9. Everything is additive.** The worker's messages do not change, so the protocol number stays at 9. F1 and F2 each carry a `minor` changeset, so merging each publishes a release.

## 5. Order of work

| Todo | What | Depends on |
|---|---|---|
| F1 | Files by path; sources in folders (D2, D4, D5) | none |
| F2 | Links (D3) | F1 |
| F3 | The guide, a check with linked folders in a real browser, and the buildanagent pack through an adapter (D6 to D8) | F2 |

## 6. Risks and open questions

- Compiler options that hold paths, such as `paths` or `typeRoots`, are not rewritten. With a shared registry each service keeps its files in a folder of its own, so an absolute path in an option would miss. `typeRoots` adds no types by itself while `types` is empty, though `/// <reference types>` still looks there.
- Checking all of the pack's sources took about 6 s and 295 MB of heap in Node (the plan review's measurement). A browser has not been timed; F3 does that.
- Documents of one group are checked again when any of them changes, whether or not they import it.
- An adapter is still needed in buildanagent: relative paths, the libraries passed as `libs`, the options the package forces dropped, the `globals` reference, its completion filter, and one group for a page's examples. Changing buildanagent is outside this plan.

## 7. Outcome

2026-12-03. F1 to F3 are done. Every non-declaration source of the pack, opened in one project, has no diagnostics, and in headless Chrome the first example's check took about half a second ([report](../research/codemirror-ts-linked-project/README.md)). Reviews changed two things above: a file supplied only under a link counts as being at its real path (D3), and no part of a path may begin with `~` (D2). buildanagent still needs its adapter; as run, it need not drop the pack's options, and keeps a group per example over one shared project, unlike section 6.
