# E2c: Let chosen documents import each other

| Field | Value |
|---|---|
| ID | `E2c` |
| Status | `done` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D2 |
| Depends on | E2b |
| ADRs | None |
| Branch | `feat/e2c-linked-documents` |
| PR title | `feat(codemirror-ts): let chosen documents import each other` |
| Size | M |
| PR | #39 |

## Goal

Documents opened into a named group share a language service and can import one another.

## Context

- [plan](../../plans/codemirror-ts-features.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `packages/codemirror-ts/src/service.ts` | `createTypeProject(options): { file(name: string): TypeService; dispose(): void }`: one language service, each `file` a view of one source in it |
| `packages/codemirror-ts/src/protocol.ts` | `open` takes an optional `group` and `name`; from the worker, `stale {doc}` when a document it imports changed. Document 0 has no group |
| `packages/codemirror-ts/src/serve.ts` | option `createProject(group)`; one project per group, and a `stale` message to the others after an update |
| `packages/codemirror-ts/src/client.ts` | `open({ group, name })` and `onStale(listener)` |
| `packages/codemirror-ts/demo/main.ts` | one editor importing another |
| `packages/codemirror-ts/bench/check.mjs` | the import |
| `packages/codemirror-ts/src/extensions.ts` | checks the editor again (`forceLinting`) when its document is stale, since the linter otherwise runs only on its own edits |

## Steps

- [x] Documents of a group resolve `./name`.
- [x] A change to one marks the others' errors out of date, and they are checked again when asked.
- [x] Raise the protocol number (D9).

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| `import { x } from './other'` | Resolves |
| A name used twice in a group | Refused |
| `declare global` in one | Seen only within its group |
| The imported editor changes while the importer is idle | The importer's errors update |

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

2026-12-03. Built as described, with these choices:

- `createTypeService` is now a project of one file, so both go through the same code.
- The worker does not work out who imports whom: a change, an opening or a closing marks every other document of the group. The editor waits `errorDelayMs` after the last such mark before asking.
- The editor is told through the linter's `needsRefresh`, not `forceLinting`, which does nothing once a check has run.
- `TypeClient.onStale` is optional; `WorkerClient` has it. The protocol is 7.

Verified by Vitest and in headless Chrome with `?linked`.

Review found that a grouped document closed before the worker was ready left a project undisposed, and that a disposed file's service answered about whatever took its name. Both are fixed.
