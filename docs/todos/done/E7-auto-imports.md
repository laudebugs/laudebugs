# E7: Add imports from suggestions

| Field | Value |
|---|---|
| ID | `E7` |
| Status | `done` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D5 |
| Depends on | E2c, E4 |
| ADRs | None |
| Branch | `feat/e7-auto-imports` |
| PR title | `feat(codemirror-ts): add imports from suggestions` |
| Size | M |
| PR | #45 |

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

- [x] Offer exports only with the option on.
- [x] Ask for the edits when an entry is accepted.
- [x] Apply together, so one undo removes both.
- [x] Identify an entry by `label`, `source` and `data` (from E4), not by its label alone.
- [x] Raise the protocol number (D9).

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

- [x] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [x] Follows the applicable guidelines
- [x] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [x] `/writing-review` run on any prose
- [x] `make check` and `make test` green
- [x] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added

## Implementation Record

2026-12-03. Built as described. Nothing is inserted until the worker has said what to import, which takes a few milliseconds; meanwhile the editor keeps track of where the word is. Where the text has changed, the word as it now stands is replaced by the name, if the reader is still typing toward it, and nothing is done otherwise. Each suggestion from another module shows the module beside its name, which also keeps two of the same name apart. `edits` is optional on `Details`. The protocol is 8.

Verified by Vitest and in headless Chrome: offered, accepted, and undone in one step.

Review found that accepting a suggestion from another file completed only the main cursor and dropped the others; every cursor is now completed, as for any suggestion.
