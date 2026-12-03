# E6: Show twoslash queries

| Field | Value |
|---|---|
| ID | `E6` |
| Status | `done` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D5, D7 |
| Depends on | E2b |
| ADRs | None |
| Branch | `feat/e6-twoslash` |
| PR title | `feat(codemirror-ts): show twoslash queries` |
| Size | M |
| PR | #28 |

## Goal

A line comment `// ^?` shows the type of the name above the caret, under the line, and updates as the code changes.

## Context

- [plan](../../plans/codemirror-ts-features.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `packages/codemirror-ts/src/service.ts` | `queries(): { at: number; text: string }[]`, finding the comments with TypeScript's scanner |
| `packages/codemirror-ts/src/protocol.ts` | the `queries` question |
| `packages/codemirror-ts/src/serve.ts` | answers it, after completions |
| `packages/codemirror-ts/src/client.ts` | `queries()` |
| `packages/codemirror-ts/src/extensions.ts` | a `twoslash` option, off by default, drawing the answers as text |
| `packages/codemirror-ts/bench/check.mjs` | a query that updates |

## Steps

- [x] Find the comments in the worker, so no new peer dependency is needed.
- [x] Ask once after the pause, for all queries together.
- [x] Shorten long types.
- [x] Raise the protocol number (D9).

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| `// ^?` on the first line | Ignored |
| A caret past the end of the line above | No annotation |
| The same text inside a string | Ignored |
| Fifty queries | One request |

## Acceptance criteria

Seen in the browser; it updates after an edit.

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

2026-12-02. Built with these differences from the table above:

- Comments are found with a pattern, and the language service's `getSpanOfEnclosingComment` rules out the same characters in a string, a template or a block comment. A scanner alone would need its own handling of templates.
- A query counts only on a line of its own.
- `queries` is optional on `TypeService` and `TypeClient`, so existing implementations keep working; it is required on what `createTypeService` (`FullTypeService`) and `connect` return.
- The answer is drawn at the end of the comment line, after `^?`, which puts it under the line it describes.
- The worker coalesces requests for queries as it does error checks, and answers them before a waiting check.

The protocol is 3. Verified in headless Chrome with five browser checks and a screenshot.

Review found that tidying a type backtracked for seconds on long runs of spaces, that a long run of query comments cost quadratic time, and that an answer could move to another line until the next pause; all three are fixed.
