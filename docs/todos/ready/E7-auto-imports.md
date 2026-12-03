# E7: Add imports from suggestions

| Field | Value |
|---|---|
| ID | `E7` |
| Status | `ready` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D2, D5 |
| Depends on | E4 |
| ADRs | None |
| Branch | `feat/e7-auto-imports` |
| PR title | `feat(codemirror-ts): add imports from suggestions` |
| Size | M |
| PR | — |

## Goal

A suggestion for something exported by another document inserts it with its import.

## Context

- [plan](../../plans/codemirror-ts-features.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `src/service.ts` | asks TypeScript for exports of other documents; returns the extra edits of an entry |
| `src/extensions.ts` | applies the entry and its edits in one transaction |

## Steps

- [ ] Include exports in completions.
- [ ] Resolve an entry's edits when it is accepted.
- [ ] Apply them together, so one undo removes both.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| The name is already imported | No second import |
| The text changed while resolving | Insert the name only |
| Edits touching another document | Not applied |

## Acceptance criteria

Browser check: accept, see the import, undo once.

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

Including exports makes completion lists larger and slower; measure with the bench.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
