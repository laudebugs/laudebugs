# E6: Show twoslash queries

| Field | Value |
|---|---|
| ID | `E6` |
| Status | `ongoing` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D5, D7 |
| Depends on | E2b |
| ADRs | None |
| Branch | `feat/e6-twoslash` |
| PR title | `feat(codemirror-ts): show twoslash queries` |
| Size | M |
| PR | — |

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

- [ ] Find the comments in the worker, so no new peer dependency is needed.
- [ ] Ask once after the pause, for all queries together.
- [ ] Shorten long types.
- [ ] Raise the protocol number (D9).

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

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
