# E5: Go to definition

| Field | Value |
|---|---|
| ID | `E5` |
| Status | `done` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D5, D7 |
| Depends on | E2b |
| ADRs | None |
| Branch | `feat/e5-go-to-definition` |
| PR title | `feat(codemirror-ts): go to definition` |
| Size | M |
| PR | #34 |

## Goal

Cmd or Ctrl click, or F12, goes to where a name is defined.

## Context

- [plan](../../plans/codemirror-ts-features.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `packages/codemirror-ts/src/service.ts` | `definition(position): { file: string; from: number; to: number }[]` |
| `packages/codemirror-ts/src/protocol.ts` | the `definition` question |
| `packages/codemirror-ts/src/serve.ts` | answers it |
| `packages/codemirror-ts/src/client.ts` | `definition()` |
| `packages/codemirror-ts/src/extensions.ts` | the click and F12, behind a `definition` option, with `onDefinition(location)` for places outside the editor |
| `packages/codemirror-ts/bench/check.mjs` | a definition in the same editor |

## Steps

- [x] Select a definition in the same document.
- [x] Hand library and globals locations to `onDefinition`; never open them.
- [x] Do nothing when there is no definition.
- [x] Raise the protocol number (D9).

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Defined in the same document | Selected and scrolled to |
| Defined in a library or the globals | `onDefinition` is called |
| Nothing there | The click behaves as usual |

## Acceptance criteria

Browser check passes, from mouse and keyboard.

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

2026-12-03. Built as described, with one addition to the shape: each definition also says whether it is `here`, in the source itself, since the editor does not know the service's file name. The click is acted on after the editor has handled it, so a click that finds nothing has already done what it usually does. A definition in the source is preferred to one elsewhere. `definition` is optional on `TypeService` and `TypeClient`. The protocol is 6.

Verified in headless Chrome by mouse and by F12.

Review found that a drag with Cmd or Ctrl held jumped to a definition and lost what had been selected; it no longer does. A double-click jumps on its first click, as in other editors, and its second click does not ask again.
