# E8: Show parameter hints

| Field | Value |
|---|---|
| ID | `E8` |
| Status | `done` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D5, D7 |
| Depends on | E2b |
| ADRs | None |
| Branch | `feat/e8-signature-help` |
| PR title | `feat(codemirror-ts): show parameter hints` |
| Size | M |
| PR | #32 |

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

- [x] Add the request.
- [x] Show the active overload and parameter.
- [x] Keep it clear of the suggestion list.
- [x] Raise the protocol number (D9).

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

- [x] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [x] Follows the applicable guidelines
- [x] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [x] `/writing-review` run on any prose
- [x] `make check` and `make test` green
- [x] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added

## Implementation Record

2026-12-02. Built as described. The key that opens the hint is Mod-Shift-Space, and `(` or `,` typed opens it; nothing is asked until then. While open, it follows the cursor and closes outside the call, on Escape or when the editor loses focus. TypeScript is asked without a reason, so a hint does not follow the cursor into the `{ }` body of a function passed as an argument. On by default. `signatureHelp` is optional on `TypeService` and `TypeClient`. The protocol is 5.

Verified in headless Chrome with browser checks and a screenshot.

Review found that Escape closed the hint before a list from another extension; the hint's Escape is now a keymap below autocompletion's. Only one signature question is out at a time.
