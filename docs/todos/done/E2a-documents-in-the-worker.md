# E2a: Hold several documents in one worker

| Field | Value |
|---|---|
| ID | `E2a` |
| Status | `done` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D2, D9 |
| Depends on | E1 |
| ADRs | None |
| Branch | `feat/e2a-documents-in-the-worker` |
| PR title | `feat(codemirror-ts): hold several documents in one worker` |
| Size | M |
| PR | #24 |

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

- [x] Pass the registry to `createLanguageService`.
- [x] Reject a question the worker does not know; today it is answered as a completion.
- [x] In the worker keep, per document, its service, source and at most one waiting error check; answer completions and hovers first, and take documents in turn.
- [x] Drop a waiting completion or hover whose document has been updated since it was asked, answering it as superseded.
- [x] Warm up the first document only.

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

- [x] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [x] Follows the applicable guidelines
- [x] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [x] `/writing-review` run on any prose
- [x] `make check` and `make test` green
- [x] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added

## Implementation Record

2026-12-02. Built as described, with two findings.

- A shared `DocumentRegistry` hands the same parsed file to every service that asks for one path at one version, without comparing the text. Two services with a `/main.ts` at version 1 saw one source between them. Each service given a registry now keeps its own files in a folder of its own, and versions the files it shares by their text.
- A question is superseded as soon as the update arrives, and an update that changes nothing supersedes nothing.

With an error check waiting, at most four questions run before it. A question that names no document, as a 0.1.0 page would send, is refused.

`bench/documents.mjs`, Apple M1 Pro, Node 24, median of eight further documents sharing a registry:

| Source | Each further document | D4 target |
|---|---|---|
| 20 lines | 4 ms, 0.9 MB | under 20 ms and 1.5 MB |
| 300 lines | 14 ms, 3.0 MB | under 60 ms and 6 MB |

Review found that a completion overtaken by typing left the editor with no list until the next keystroke: CodeMirror waits after `null`. The extensions now give it an empty result that the typing outdates, so it asks again; a browser check covers it. The services' folders are also kept out of messages, and shared versions are held per registry.
