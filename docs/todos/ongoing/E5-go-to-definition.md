# E5: Go to definition

| Field | Value |
|---|---|
| ID | `E5` |
| Status | `ongoing` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D5, D7 |
| Depends on | E2b |
| ADRs | None |
| Branch | `feat/e5-go-to-definition` |
| PR title | `feat(codemirror-ts): go to definition` |
| Size | M |
| PR | — |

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

- [ ] Select a definition in the same document.
- [ ] Hand library and globals locations to `onDefinition`; never open them.
- [ ] Do nothing when there is no definition.
- [ ] Raise the protocol number (D9).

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

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
