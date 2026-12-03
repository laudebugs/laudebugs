# E8: Show parameter hints

| Field | Value |
|---|---|
| ID | `E8` |
| Status | `ongoing` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D5, D7 |
| Depends on | E2b |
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
| `packages/codemirror-ts/src/service.ts` | `signatureHelp(position): { signatures: string[]; active: number; parameter: { from, to } | null } | null` |
| `packages/codemirror-ts/src/protocol.ts` | the `signatureHelp` question |
| `packages/codemirror-ts/src/serve.ts` | answers it |
| `packages/codemirror-ts/src/client.ts` | `signatureHelp()` |
| `packages/codemirror-ts/src/extensions.ts` | a tooltip opened by `(` and `,` or a key, closed outside the call, behind a `signatureHelp` option |
| `packages/codemirror-ts/bench/check.mjs` | a two-parameter function |

## Steps

- [ ] Add the request.
- [ ] Show the active overload and parameter.
- [ ] Keep it clear of the suggestion list.
- [ ] Raise the protocol number (D9).

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Several overloads | The active one, with its number |
| The cursor leaves the call | Closes |
| Escape with a list and a hint open | Closes the list first |
| Opened from the keyboard | Works without a pointer |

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

None.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
