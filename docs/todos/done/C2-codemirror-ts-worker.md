# C2: The worker protocol and client

| Field | Value |
|---|---|
| ID | `C2` |
| Status | `done` |
| Plan | [plan](../../plans/codemirror-ts.md), D4 |
| Depends on | C1 |
| ADRs | None |
| Branch | `feat/c2-codemirror-ts-worker` |
| PR title | `feat(codemirror-ts): run the service in a worker` |
| Size | M |
| PR | [#15](https://github.com/laudebugs/laudebugs/pull/15) |

## Goal

The service runs behind `postMessage`, and the page talks to it through a promise-based client.

## Context

- [plan](../../plans/codemirror-ts.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `packages/codemirror-ts/src/protocol.ts` | (new) request and response types |
| `packages/codemirror-ts/src/serve.ts` | (new) the worker side: `serve(port, create)`, where `create(): TypeService \| Promise<TypeService>` is the application's, so it chooses `ts` and the libraries |
| `packages/codemirror-ts/src/client.ts` | (new) `connect(port, { readyTimeoutMs })` returning an async client with `dispose` |
| `packages/codemirror-ts/src/index.ts` | export `serve` and `connect` |

## Steps

- [x] Define the messages with an id on each request.
- [x] Implement both sides against a minimal port interface.
- [x] Test them over a Node `MessageChannel`.
- [x] Warm the service up when it starts: run one completion and one error check before the first request.
- [x] Let completions go ahead of a waiting error check, and keep only the newest error check waiting.
- [x] Add a `bench` script that prints the times of the first and later requests, run by hand before a release. No timing assertion runs in CI.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Replies arriving out of order | Each promise gets its own reply |
| A burst of edits, each asking for errors | One error check runs for the burst, after any waiting completion |
| The service throws | That request rejects; later requests still work |
| `dispose` with requests pending | They reject; nothing hangs |
| `create` throws or rejects | `serve` reports it; requests reject with that reason |
| Nothing reports ready within `readyTimeoutMs`, as when the worker script fails to load | Requests reject with a reason |

## Acceptance criteria

The edge cases hold.

## Tests

Vitest over a `MessageChannel`.

## Verification

```sh
make check
make test
```

## Release

No changeset (plan D8).

## Docs to update

`packages/codemirror-ts/README.md`, `docs/agents/layout.md`.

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

2026-12-02. Built as described; also `bench/bench.mjs`, and `test/ports.dom.ts`, which type-checks that a browser's `Worker` and `MessagePort` fit the client. The bench on an Apple M1 Pro, in Node over a `MessageChannel`: ready in 30 to 115 ms; with the warm-up the first completion took 3 to 14 ms and the first error check 2 to 24 ms. The Opus review ran it in a dedicated worker in headless Chrome, with TypeScript bundled by esbuild (9.5 MB unminified): ready in about 300 ms served locally, requests sent before ready were answered, and a missing script and a syntax error each rejected through `onerror`. Left as it is: under typing faster than completions are answered, error checks wait until typing pauses.
