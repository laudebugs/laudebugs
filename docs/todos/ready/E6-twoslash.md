# E6: Show twoslash queries

| Field | Value |
|---|---|
| ID | `E6` |
| Status | `ready` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D5 |
| Depends on | E2 |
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
| `src/extensions.ts` | an optional `twoslash` feature |
| `src/service.ts` | answers several positions in one request |

## Steps

- [ ] Find the queries from the syntax tree, only in visible lines.
- [ ] Ask once per change after the pause, for all queries together.
- [ ] Render as text; shorten long types.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| `// ^?` on the first line | Ignored |
| A caret past the end of the line above | No annotation |
| Many queries | One request |
| The same text inside a string | Ignored |

## Acceptance criteria

Seen in the browser; it updates after an edit.

## Tests

Browser checks added to E1's script, plus Vitest for the worker side.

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

Needs the language extension for the syntax tree; say so in the README.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
