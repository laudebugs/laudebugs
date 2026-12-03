# E8: Show parameter hints

| Field | Value |
|---|---|
| ID | `E8` |
| Status | `ready` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D5 |
| Depends on | E2 |
| ADRs | None |
| Branch | `feat/e8-signature-help` |
| PR title | `feat(codemirror-ts): show parameter hints` |
| Size | M |
| PR | — |

## Goal

While typing a call, the signature shows with the current parameter marked.

## Context

- [plan](../../plans/codemirror-ts-features.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `src/service.ts`, `protocol.ts`, `client.ts` | a signature help request |
| `src/extensions.ts` | a tooltip opened by `(` and `,`, closed outside the call |

## Steps

- [ ] Add the request.
- [ ] Show the active overload and parameter.
- [ ] Keep it clear of the suggestion list.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Several overloads | The active one, with its number |
| The cursor leaves the call | Closes |
| Escape with a list and a hint open | Closes the list first |

## Acceptance criteria

Browser check for a two-parameter function.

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
