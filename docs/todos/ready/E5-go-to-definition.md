# E5: Go to definition

| Field | Value |
|---|---|
| ID | `E5` |
| Status | `ready` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D5 |
| Depends on | E2 |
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
| `src/service.ts`, `protocol.ts`, `client.ts` | a definition request |
| `src/extensions.ts` | the click and key, and an `onDefinition` option for other documents and libraries |

## Steps

- [ ] Add the request, returning document name and range.
- [ ] Select the definition in the same editor.
- [ ] Hand other places to the option; do nothing without it.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| A name defined in the same document | Selected and scrolled to |
| Defined in another document | The option is called with its name and range |
| Defined in a library file | The option is called; nothing else |
| Nothing there | The click behaves as usual |

## Acceptance criteria

Browser checks for the same document and another document.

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

None.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
