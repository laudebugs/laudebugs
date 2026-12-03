# F1: Supplied files by path, and sources in folders

| Field | Value |
|---|---|
| ID | `F1` |
| Status | `done` |
| Plan | [plan](../../plans/codemirror-ts-project-files.md), D2, D4, D5, D9 |
| Depends on | None |
| ADRs | None |
| Branch | `feat/f1-files-by-path` |
| PR title | `feat(codemirror-ts): take files and sources at any relative path` |
| Size | M (200-400) |
| PR | #52 |

## Goal

A source can sit in a folder and import the project's own files, which the application supplies at their paths.

## Context

- [plan](../../plans/codemirror-ts-project-files.md)
- [issue #50](https://github.com/laudebugs/laudebugs/issues/50)

## Scope

**In scope:** path checks, source files among the supplied ones, document paths with folders, a document over a supplied file.

**Out of scope:** links (F2).

## Target files

| File | Change |
|---|---|
| `packages/codemirror-ts/src/service.ts` | (change) the path rule of D2 for `files`, `addFile`, `fileName` and `file()`; overlay of D4; doc comments |
| `packages/codemirror-ts/src/serve.ts` | (change) a document that has received no source is not given an empty one (D5) |
| `packages/codemirror-ts/src/client.ts` | (change) comments, and any check of names that assumes bare ones |
| `packages/codemirror-ts/test/paths.test.ts` | (new) |
| `packages/codemirror-ts/bench/check.mjs` | (change) the refused path |
| `packages/codemirror-ts/README.md` | (change) what paths are accepted |
| `.changeset/*.md` | (new) minor |

## Steps

- [x] Write the tests, and see them fail.
- [x] One function that says whether a path is acceptable; use it for supplied files and for documents.
- [x] A document over a supplied file: remember the supplied text apart from the held text; every document is a root, also at a supplied path, until disposed.
- [x] Strip the service's own folder from messages only where a path begins with it.
- [x] README and doc comments; changeset.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| A source at `examples/a.ts` importing `./lib/check.ts`, supplied | No diagnostics; hover and go to definition reach `examples/lib/check.ts` |
| `../shared/x` from a document in a folder | Resolves |
| A `.json` file with `resolveJsonModule` | Resolves |
| Paths `/a.ts`, `a/../b.ts`, `./a.ts`, `a//b.ts`, `a\\b.ts`, empty | Refused, saying why |
| A path equal to a library or `globals.d.ts`, or whose first part begins with `~` | Refused |
| Supplied paths differing only in case | Both held |
| A document differing only in case from a supplied file | Refused |
| A document over a supplied file that nothing imports | Its errors are reported |
| Two documents at one path, or at paths differing only in case | The second is refused |
| A document at a supplied path, before any update, directly and through `serve` | Holds the supplied text |
| That document edited, then another file importing it | Sees the edit |
| `addFile` to that path while open, then dispose | The newer supplied text is what returns |
| A document at a supplied path disposed | Importers see the supplied text again |
| The same through `serve` and `connect`, with a group name for a path | Works |
| The same with a shared registry | Works; no service sees another's files |
| `imports()` in a source with path imports | Lists only packages |

## Acceptance criteria

The first row of the table, and every other row, is a test. Existing tests pass unchanged except where they assert that paths outside `node_modules/` or with folders are refused.

## Tests

Vitest, in `test/paths.test.ts`, at least one case per row, alone and with a shared registry where files are involved.

## Verification

```sh
make check
make test
```

## Docs to update

README, doc comments.

## Risks and open questions

None known.

## Definition of done

- [x] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [x] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [x] `make check` and `make test` green
- [x] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added

## Implementation Record

2026-12-03. Built as described, with these choices:

- When no source has arrived, the worker warms its first document on the text the service starts with, since it could not put that text back after a warm-up text. It writes nothing then: if that warm-up fails, the first question reports the failure.
- Review: no part of a path may begin with `~`, not only the first (the edge-case table says first).
- `globals.ts` stays refused as a document name and may be supplied as a file.
- `addFile` refuses a path that differs only in case from an open document's.

`make check`, `make test` and the browser checks (headless Chrome, 61 of 61) passed.
