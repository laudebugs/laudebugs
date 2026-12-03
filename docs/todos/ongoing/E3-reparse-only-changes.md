# E3: Reparse only what changed

| Field | Value |
|---|---|
| ID | `E3` |
| Status | `ongoing` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D4 |
| Depends on | E2b |
| ADRs | None |
| Branch | `feat/e3-reparse-only-changes` |
| PR title | `feat(codemirror-ts): reparse only what changed` |
| Size | S (under 200 changed lines) |
| PR | — |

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

- [ ] Measure first.
- [ ] The worker finds the range itself (about 0.6 ms at 150 KB); the protocol keeps sending the whole text, which takes under 0.1 ms.
- [ ] Keep it only if it helps; record both.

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

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
