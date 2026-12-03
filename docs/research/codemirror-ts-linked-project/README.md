# codemirror-ts type-checks a linked repository through a 57-line adapter

As of December 2026: `@laudebugs/codemirror-ts` built from `main` after [F2](../../todos/done/F2-links.md), TypeScript 6.0.3. For the [project files plan](../../plans/codemirror-ts-project-files.md). Claims are checked in the [fact-check log](fact-check-codemirror-ts-linked-project.md).

## A pack of 594 files was built without changing buildanagent

A types pack was built with buildanagent's `typesPack`, from a local checkout at `cd472f0f`, for the 7 numbered examples of `packages/harness/examples`: 594 files and 31 links, 6.8 MB as JSON and 1.38 MB gzipped. buildanagent was not changed. A [throwaway adapter](notes/adapter.md) gives the pack to the package.

## All the pack's sources check clean

In Node, all 235 TypeScript sources of the pack that are not declarations (226 under its `packages/` folder, one script and 8 in its dependencies), opened as documents of one project:

| Pack given with | Diagnostics |
|---|---|
| Its links | 0 |
| No links | 282 |

With links this took 3 seconds and 292 MB of heap, on a machine busy with other work.

## In a browser the first example takes about half a second

Headless Chrome 158 on an Apple M1 Pro, the worker and the pack served from the same machine, three loads. The adapter's worker opened the 7 examples in turn, each as its own group of one shared project.

| Measure | Time |
|---|---|
| Client ready, with the pack fetched and the project made | 276 to 288 ms |
| First example's first error check | 425 to 460 ms |
| Second example's first error check | 37 to 46 ms |
| Each later example's first check | 23 to 205 ms |
| A check after a type error was typed in, which reported it (2322) | 13 to 15 ms |
| A completion after that | 8 to 17 ms |

The worker's JavaScript heap was 90 MB after each load. None of the 7 examples had a diagnostic, and no page error was reported.

## 57 lines replace 126, and four jobs stay with the adapter

buildanagent's `type-service.ts` and `ts-worker.ts`, read from its `main` on 3 December 2026, hold 126 lines of code; the adapter holds 57, counting neither blank lines nor comment lines. The adapter still has to:

- make the pack's paths relative, and pass its `lib.*.d.ts` files as `libs`;
- bring in `@types/node` through `globals`, by its real path;
- filter completions;
- give every example the same project, while the page still opens each example as its own group.

It also drops the pack's `lib`, `types`, `typeRoots` and `noEmit` options, which it need not: the package sets three of them itself, and with `typeRoots` left in, the 235 sources still had no diagnostics (checked in Node).

The adapter differs from the original: its list of built-in names is cut short, and it does not drop completions of the kind `warning`. The package's service also answers definitions and the other questions the original leaves empty; those were not tried on this pack.

## Not checked

- buildanagent's own page and editor with the adapter.
- A pack from buildanagent's current `main`, or for a harness other than `packages/harness`.
- A slow network, another browser or another machine.
