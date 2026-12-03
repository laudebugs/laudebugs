# codemirror-ts types a linked repository through a 57-line adapter

As of December 2026: `@laudebugs/codemirror-ts` built from `main` after [F2](../../todos/done/F2-links.md), TypeScript 6.0.3. For the [project files plan](../../plans/codemirror-ts-project-files.md). Claims are checked in the [fact-check log](fact-check-codemirror-ts-linked-project.md).

## What was run

A types pack was built with buildanagent's `typesPack`, from a local checkout at `cd472f0f`, for the 7 numbered examples of `packages/harness/examples`: 594 files and 31 links, 6.8 MB as JSON and 1.38 MB gzipped. buildanagent was not changed. A [throwaway adapter](notes/adapter.md) gives the pack to the package.

## All the pack's sources check clean

In Node, all 226 TypeScript sources of the pack that are not declarations, opened as documents of one project:

| Pack given with | Diagnostics |
|---|---|
| Its links | 0 |
| No links | 279 |

With links this took 4 to 8 seconds and about 290 MB of heap, over several runs.

## In a browser the first example takes about half a second

Headless Chrome 158 on an Apple M1 Pro, the worker and the pack served from the same machine, three loads. The adapter's worker held the 7 examples, each opened in turn.

| Measure | Time |
|---|---|
| Client ready, with the pack fetched and the project made | 285 to 343 ms |
| First example's first error check | 488 to 575 ms |
| Second example's first error check | 49 to 69 ms |
| Each later example's first check | 30 to 144 ms |
| A check after a type error was typed in, which reported it (2322) | 13 to 16 ms |
| A completion after that | 11 to 25 ms |

The worker's JavaScript heap was 90 MB after each load. None of the 7 examples had a diagnostic, and no page error was reported.

## What the adapter replaces

buildanagent's `type-service.ts` and `ts-worker.ts`, read from its `main` on 3 December 2026, hold 126 lines of code; the adapter holds 57, counting neither blank lines nor comment lines. The adapter still has to:

- make the pack's paths relative, and pass its `lib.*.d.ts` files as `libs`;
- drop the `lib`, `types`, `typeRoots` and `noEmit` options;
- bring in `@types/node` through `globals`, by its real path;
- filter completions;
- give every example one project, behind the group per example that the page asks for.

It differs from the original: its list of built-in names is cut short, and it does not drop completions of the kind `warning`. The package's service also answers definitions and the other questions the original leaves empty; those were not tried on this pack.

## Not checked

- buildanagent's own page and editor with the adapter.
- A pack from buildanagent's current `main`, or for a harness other than `packages/harness`.
- A slow network, another browser or another machine.
