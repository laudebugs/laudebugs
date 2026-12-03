# E2: One worker, many documents

| Field | Value |
|---|---|
| ID | `E2` |
| Status | `ready` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D2, D3 |
| Depends on | E1 |
| ADRs | None |
| Branch | `feat/e2-shared-worker` |
| PR title | `feat(codemirror-ts): one worker, many documents` |
| Size | L: split before starting (E2a protocol and service, E2b client, extensions and demo) |
| PR | — |

## Goal

Several editors on a page share one worker, and each gets only its own answers.

## Context

- [plan](../../plans/codemirror-ts-features.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `src/service.ts` | several named sources in one service |
| `src/protocol.ts`, `serve.ts`, `client.ts` | every message names a document; `client.open(name)` returns a document client |
| `src/extensions.ts` | `typescript(document)`; the one-editor-per-client guard becomes one editor per document |
| `demo/` | two editors on one worker, one importing the other |

## Steps

- [ ] Service: add, change and remove documents; imports between them resolve.
- [ ] Protocol: one waiting error check per document; completions still go first; documents take turns.
- [ ] Client: documents are opened and closed; disposing the client closes all.
- [ ] Re-check the other documents' errors when one they import changes.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Two editors, different code | Neither sees the other's errors or suggestions |
| `import { x } from './other'` | Resolves; a change in `other` updates the importer's errors |
| The same name opened twice | Refused with a reason |
| One document typed in constantly | The others' checks are still answered |
| A closed document's pending requests | Reject |

## Acceptance criteria

The two-editor demo passes the browser checks; D4's further-document target is measured and recorded.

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

Changes the interface of 0.1.0.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
