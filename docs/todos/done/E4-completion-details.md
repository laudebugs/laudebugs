# E4: Show signature and documentation beside suggestions

| Field | Value |
|---|---|
| ID | `E4` |
| Status | `done` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D5, D7 |
| Depends on | E2b |
| ADRs | None |
| Branch | `feat/e4-completion-details` |
| PR title | `feat(codemirror-ts): show signature and documentation beside suggestions` |
| Size | M |
| PR | #30 |

## Goal

The selected suggestion shows its signature, documentation and tags, asked for only then.

## Context

- [plan](../../plans/codemirror-ts-features.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `packages/codemirror-ts/src/service.ts` | `details(position, entry): { signature, documentation, tags } | null`, where `entry` is `{ label, source?, data? }`; `Completion` gains the optional `source` and `data` TypeScript gives, passed back untouched |
| `packages/codemirror-ts/src/protocol.ts` | the `details` question: `ask` gains an optional `entry`, and `Results.details` is what `details` returns |
| `packages/codemirror-ts/src/serve.ts` | answers it |
| `packages/codemirror-ts/src/client.ts` | `details()` |
| `packages/codemirror-ts/src/extensions.ts` | CodeMirror's `info` for a completion, behind a `details` option; icons for every kind |
| `packages/codemirror-ts/bench/check.mjs` | details of a documented function |

## Steps

- [x] Never ask for every entry: about 300 entries took 100 to 200 ms, one takes under 1 ms.
- [x] Render as text, never as HTML.
- [x] Drop details that arrive after the selection moved.
- [x] Raise the protocol number (D9).

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Moving down the list quickly | No stale details |
| No documentation | Signature only |
| Documentation containing `<script>` | Shown as text |
| The option off | No request |

## Acceptance criteria

Seen in the browser; no request for entries never selected.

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

2026-12-02. Built as described. Details are on unless `details: false`, and are asked for the selected entry, about the text as it is when it is selected. A `details` question waits with completions and hovers and is superseded like them. `details` is optional on `TypeService` and `TypeClient`, as `queries` is. The protocol is 4.

Verified in headless Chrome with browser checks and a screenshot. CodeMirror leaves the arrow keys to the editor for a moment after a list opens, which the checks wait out.

TypeScript gives no details for a statement label, so a suggested label shows nothing beside it.
