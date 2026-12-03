# E3: Reparse only what changed

| Field | Value |
|---|---|
| ID | `E3` |
| Status | `done` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D4 |
| Depends on | E2b |
| ADRs | None |
| Branch | `feat/e3-reparse-only-changes` |
| PR title | `feat(codemirror-ts): reparse only what changed` |
| Size | S (under 200 changed lines) |
| PR | #38 |

## Goal

Long documents are cheaper to type in.

## Context

- [plan](../../plans/codemirror-ts-features.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `packages/codemirror-ts/src/service.ts` | keeps the previous text, finds the changed span from the common start and end, and gives TypeScript that change range |
| `packages/codemirror-ts/bench/browser.mjs` | prints 300 and 2,000 lines |

## Steps

- [x] Measure first.
- [x] The worker finds the range itself (about 0.6 ms at 150 KB); the protocol keeps sending the whole text, which takes under 0.1 ms.
- [x] Keep it only if it helps; record both.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Random edits, many times | Diagnostics equal those of a fresh service |
| The whole text replaced | Correct |

## Acceptance criteria

Before and after recorded. In a trial at 2,000 lines completions went from about 22 ms to 13 ms and error checks from 226 ms to 202 ms.

## Tests

Vitest with randomized edits.

## Verification

```sh
make check
make test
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
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [x] `make check` and `make test` green
- [x] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added

## Implementation Record

2026-12-03. Built, measured and not kept: the service goes on giving TypeScript the whole text. Only the benchmark changes; it now measures 300 and 2,000 lines, and a check after a character typed half way down.

The version tried gave TypeScript a snapshot whose `getChangeRange` compared the common start and end with the text last parsed. 150 random sequences of edits, alone and with a shared registry, reported the same diagnostics as a new service, so it was correct. It was slower. Medians in headless Chrome on the same machine, two runs each:

| 2,000 lines, one editor | Whole text | Change range |
|---|---|---|
| A later completion | 9-10 ms | 23-25 ms |
| A check after typing | 42-43 ms | 57-63 ms |
| A completion asked during an error check | 42-44 ms | 39-43 ms |

At 300 lines the two differed by 2 ms or less. TypeScript 6.0.3's parser alone, in Node, took longer to update a file than to parse it afresh: 55 ms against 4 ms for 2,000 lines of short statements, and 9 ms against 2 ms for 1,300 lines of functions, as a module or not. The trial quoted under Acceptance criteria, which found a gain, was not reproduced; its method is not recorded.
