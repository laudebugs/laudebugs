# E2b: Give each editor its own document on a shared worker

| Field | Value |
|---|---|
| ID | `E2b` |
| Status | `ongoing` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D2, D5 |
| Depends on | E2a |
| ADRs | None |
| Branch | `feat/e2b-documents-in-the-editor` |
| PR title | `feat(codemirror-ts): give each editor its own document on a shared worker` |
| Size | M |
| PR | — |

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

- [ ] Add `open()`.
- [ ] Add the feature switches, each tested.
- [ ] Show the shared registry and libraries in the README, and starting the worker early.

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

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
