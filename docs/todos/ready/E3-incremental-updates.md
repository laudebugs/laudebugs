# E3: Send and re-read only what changed

| Field | Value |
|---|---|
| ID | `E3` |
| Status | `ready` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D4 |
| Depends on | E2 |
| ADRs | None |
| Branch | `feat/e3-incremental-updates` |
| PR title | `feat(codemirror-ts): send and re-read only what changed` |
| Size | M |
| PR | — |

## Goal

Typing in a long document costs about the same as in a short one.

## Context

- [plan](../../plans/codemirror-ts-features.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `src/protocol.ts`, `client.ts` | an update sends the changed ranges |
| `src/service.ts` | snapshots report their change range, so TypeScript reuses the rest of the tree |
| `src/extensions.ts` | CodeMirror's change set becomes the update |

## Steps

- [ ] Measure error checks and completions at 300 and 2,000 lines first.
- [ ] Implement ranged updates with a version, falling back to the whole text when versions disagree.
- [ ] Measure again; keep the change only if it helps, and record both.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Several changes in one transaction | The worker's text equals the editor's |
| A lost or out-of-order update | Detected by version; the whole text is sent |
| Random edits, many times | The two texts stay equal |

## Acceptance criteria

The texts never differ in a randomized test; before and after numbers recorded.

## Tests

Vitest with randomized edits; browser checks.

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
