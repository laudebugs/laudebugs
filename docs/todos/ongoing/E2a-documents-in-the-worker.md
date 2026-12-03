# E2a: Hold several documents in one worker

| Field | Value |
|---|---|
| ID | `E2a` |
| Status | `ongoing` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D2, D9 |
| Depends on | E1 |
| ADRs | None |
| Branch | `feat/e2a-documents-in-the-worker` |
| PR title | `feat(codemirror-ts): hold several documents in one worker` |
| Size | M |
| PR | — |

## Goal

One worker can serve several documents, each with its own language service, without any change for 0.1.0 users.

## Context

- [plan](../../plans/codemirror-ts-features.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `packages/codemirror-ts/src/service.ts` | `createTypeService` takes an optional `registry: ts.DocumentRegistry` |
| `packages/codemirror-ts/src/protocol.ts` | to the worker: `open {doc}`, `close {doc}`, and a `doc` on `update` and `ask`. From it: `ready {protocol: 2}`, `opened {doc}`, `failed {doc?, error}` (with no `doc`, the whole worker failed) and `answer {id, superseded: true}` |
| `packages/codemirror-ts/src/serve.ts` | calls `create()` once per document; schedules across documents |
| `packages/codemirror-ts/src/client.ts` | sends document 0, refuses a worker of another protocol, and resolves a superseded completion as an empty list at the asked position and a superseded hover as `null` |
| `packages/codemirror-ts/bench/documents.mjs` | (new) in Node, prints time and memory for further documents at 20 and 300 lines |

## Steps

- [ ] Pass the registry to `createLanguageService`.
- [ ] Reject a question the worker does not know; today it is answered as a completion.
- [ ] In the worker keep, per document, its service, source and at most one waiting error check; answer completions and hovers first, and take documents in turn.
- [ ] Drop a waiting completion or hover whose document has been updated since it was asked, answering it as superseded.
- [ ] Warm up the first document only.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| One document typed in constantly | Other documents' error checks are still answered |
| A closed document with requests waiting | They are rejected |
| `create` fails for a later document | That document's requests reject; others work |
| A worker of protocol 1 | The client refuses it with a reason |
| Two services given one registry | The libraries are parsed once |

## Acceptance criteria

The existing tests and browser checks pass unchanged; `bench/documents.mjs` figures are recorded against D4's further-document targets.

## Tests

Vitest over a `MessageChannel`; the browser checks for several documents come with E2b.

## Verification

```sh
make check
make test
pnpm --filter @laudebugs/codemirror-ts check:browser
```

## Release

A `minor` changeset: `createTypeService` gains `registry`.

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
