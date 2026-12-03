# E2b: Give each editor its own document on a shared worker

| Field | Value |
|---|---|
| ID | `E2b` |
| Status | `done` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D2, D5 |
| Depends on | E2a |
| ADRs | None |
| Branch | `feat/e2b-documents-in-the-editor` |
| PR title | `feat(codemirror-ts): give each editor its own document on a shared worker` |
| Size | M |
| PR | #26 |

## Goal

Several editors on a page use one worker, each seeing only its own answers.

## Context

- [plan](../../plans/codemirror-ts-features.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `packages/codemirror-ts/src/client.ts` | `TypeClient.open(): TypeClient` returns a client for a new document; disposing it closes that document, disposing the first closes all |
| `packages/codemirror-ts/src/extensions.ts` | `typescript(client, options)` gains `completions`, `errors` and `hover` booleans; the guard stays one editor per client |
| `packages/codemirror-ts/demo/main.ts` | several editors on one worker |
| `packages/codemirror-ts/demo/worker.ts` | one registry and one copy of the libraries for all documents |
| `packages/codemirror-ts/bench/check.mjs` | two editors with different code |
| `packages/codemirror-ts/bench/browser.mjs` | prints memory and timings with documents on one worker |

## Steps

- [x] Add `open()`.
- [x] Add the feature switches, each tested.
- [x] Show the shared registry and libraries in the README, and starting the worker early.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Two editors, different code | Neither sees the other's errors or suggestions |
| An editor destroyed | Its document is closed; others work |
| `open()` after dispose | Rejected |
| A feature switched off | No request for it is sent |

## Acceptance criteria

The browser checks pass with two editors on one worker; `bench:browser` records memory with four editors against one, and D4's timings.

## Tests

Vitest for the worker side and the sources; browser checks added to `bench/check.mjs`.

## Verification

```sh
make check
make test
pnpm --filter @laudebugs/codemirror-ts check:browser
```

## Release

A `minor` changeset.

## Docs to update

`packages/codemirror-ts/README.md`.

## Risks and open questions

None.

## Definition of done

- [x] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [x] Follows the applicable guidelines
- [x] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [x] `/writing-review` run on any prose
- [x] `make check` and `make test` green
- [x] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added

## Implementation Record

2026-12-02. Built as described; the demo gained `?off=completions,errors,hover` so that the switches are checked in the browser. No message changed, so the protocol stays 2. Sixteen browser checks pass.

`bench:browser`, Apple M1 Pro, served locally, headless Chrome:

| Editors, workers | Workers ready | Page ready | Worker heap | 300 lines: first completion, later, during an error check |
|---|---|---|---|---|
| 1 on 1 | 333 ms | 486 ms | 11.9 MB | 12 ms, 4 ms, 12 ms |
| 4 on 1 | 301 ms | 421 ms | 13.0 MB | 12 ms, 4 ms, 12 ms |
| 4 on 4, before (E1) | 498 ms | 635 ms | 47.7 MB | 22 ms, 4 ms, 12 ms |

The four editors hold the same short source. Completion times meet D4. Worker readiness ranged from 275 to 333 ms across runs, around its 300 ms target.

`open` is on a new `WorkerClient`, which `connect` returns, rather than on `TypeClient` as the table above says, so that code implementing `TypeClient` keeps working (D2). Review also found that a disposed opened client could still open documents; it now cannot. Each switch is checked in the browser on its own. `bench/browser.mjs` needed no change: since the demo shares a worker, its four-editor run measures that.
