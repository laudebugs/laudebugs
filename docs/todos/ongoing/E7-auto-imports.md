# E7: Add imports from suggestions

| Field | Value |
|---|---|
| ID | `E7` |
| Status | `ongoing` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D5 |
| Depends on | E2c, E4 |
| ADRs | None |
| Branch | `feat/e7-auto-imports` |
| PR title | `feat(codemirror-ts): add imports from suggestions` |
| Size | M |
| PR | — |

## Goal

A suggestion for something another document of the group exports inserts it with its import.

## Context

- [plan](../../plans/codemirror-ts-features.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `packages/codemirror-ts/src/service.ts` | `completions(position, { autoImport })` turns on `includeCompletionsForModuleExports`; `details` also returns `edits: { from, to, insert }[]` for an entry with a `source` |
| `packages/codemirror-ts/src/protocol.ts` | `ask` for completions gains `autoImport`; `Results.details` gains `edits` |
| `packages/codemirror-ts/src/serve.ts` | answers them |
| `packages/codemirror-ts/src/client.ts` | passes them on |
| `packages/codemirror-ts/src/extensions.ts` | an `autoImport` option, off by default; applies entry and edits in one transaction |
| `packages/codemirror-ts/bench/check.mjs` | accept and undo |

## Steps

- [ ] Offer exports only with the option on.
- [ ] Ask for the edits when an entry is accepted.
- [ ] Apply together, so one undo removes both.
- [ ] Identify an entry by `label`, `source` and `data` (from E4), not by its label alone.
- [ ] Raise the protocol number (D9).

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Already imported | No second import |
| The text changed while resolving | Insert the name only |
| Edits to another document | Not applied |
| The option off | No exports offered |

## Acceptance criteria

Browser check passes.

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

Applications that cannot run imports, like the blog, must leave it off.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
