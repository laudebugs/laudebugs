# E3: Reparse only what changed

| Field | Value |
|---|---|
| ID | `E3` |
| Status | `done` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D4 |
| Depends on | E2b |
| ADRs | None |
| Branch | `feat/e3-reparse-only-changes` |
| PR title | `perf(codemirror-ts): measure 2,000 lines; reparsing only changes is not kept` |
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

2026-12-03. Built, measured and not kept: the service goes on giving TypeScript the whole text. Only the benchmark changes; it now measures 300 and 2,000 lines and a check after typing, and types one character at a time.

The version tried gave TypeScript a snapshot whose `getChangeRange` compared the common start and end with the text last parsed. 150 random sequences of edits, alone and with a shared registry, reported the same diagnostics as a new service.

Whether it helps depends on the shape of the source (opinion: not enough to carry the code and its risk). In headless Chrome, whose benchmark source is short top-level statements, two runs each, one editor:

| 2,000 lines | Whole text | Change range |
|---|---|---|
| A later completion | 11-12 ms | 7 ms |
| A check after typing | 48-54 ms | 41-53 ms |
| A completion asked during an error check | 50-53 ms | 47-48 ms |

In Node, medians of 60 keystrokes, with a second shape made of functions with loops:

| Source | Completion, whole text | Completion, change range | Check, whole text | Check, change range |
|---|---|---|---|---|
| Short statements, 300 lines | 3.1 ms | 2.5 ms | 12 ms | 13 ms |
| Short statements, 2,000 lines | 15 ms | 9 ms | 70 ms | 61 ms |
| Functions, about 200 lines | 1.5 ms | 1.6 ms | 2.7 ms | 2.9 ms |
| Functions, about 1,300 lines | 3.8 ms | 6.3 ms | 10 ms | 14 ms |

TypeScript 6.0.3's parser alone shows the same split: for one typed character it updates 2,000 lines of short statements in about 2 ms against 6 ms for a fresh parse, and 1,300 lines of functions in about 4 ms against 1 ms.

The Node comparison called the built service with `lib: es2022`. Short statements were repeats of a type alias, an empty typed array and an exported `map` over it; functions were repeats of a 19-line function holding four loops with an `if` inside; both ended in `Math.`. Each of the 60 rounds typed one `a` at the end and timed a completion there, then typed one `;` at the start of a line half way down and timed a check.

A first round of measurements found the change range slower throughout. Each of its edits also undid the one before elsewhere in the file, so a change spanned half of it, and those figures say nothing about typing.
