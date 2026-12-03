# E4: Show signature and documentation beside suggestions

| Field | Value |
|---|---|
| ID | `E4` |
| Status | `ongoing` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D5, D7 |
| Depends on | E2b |
| ADRs | None |
| Branch | `feat/e4-completion-details` |
| PR title | `feat(codemirror-ts): show signature and documentation beside suggestions` |
| Size | M |
| PR | — |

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

- [ ] Never ask for every entry: about 300 entries took 100 to 200 ms, one takes under 1 ms.
- [ ] Render as text, never as HTML.
- [ ] Drop details that arrive after the selection moved.
- [ ] Raise the protocol number (D9).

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

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
