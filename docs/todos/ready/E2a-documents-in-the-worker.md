# E2a: Hold several documents in one worker

| Field | Value |
|---|---|
| ID | `E2a` |
| Status | `ready` |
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
| `packages/codemirror-ts/src/protocol.ts` | messages `open {doc}` and `close {doc}`; `update` and `ask` name a `doc`; `ready` carries `protocol: 2` |
| `packages/codemirror-ts/src/serve.ts` | calls `create()` once per document; schedules across documents |
| `packages/codemirror-ts/src/client.ts` | sends document 0, and refuses a worker of another protocol |

## Steps

- [ ] Pass the registry to `createLanguageService`.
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

The existing tests and browser checks pass unchanged; D4's further-document figures are measured and recorded.

## Tests

Vitest for the worker side and the sources; browser checks added to `bench/check.mjs`.

## Verification

```sh
make check
make test
pnpm --filter @laudebugs/codemirror-ts check:browser
```

## Release

No changeset: nothing new is reachable until E2b.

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
