# F2: Follow links to real paths

| Field | Value |
|---|---|
| ID | `F2` |
| Status | `done` |
| Plan | [plan](../../plans/codemirror-ts-project-files.md), D3, D9 |
| Depends on | F1 |
| ADRs | None |
| Branch | `feat/f2-links` |
| PR title | `feat(codemirror-ts): follow links between supplied paths` |
| Size | S (under 200 changed lines) |
| PR | #53 |

## Goal

Packages reached through links, as pnpm lays them out, resolve, and resolve their own dependencies from their real folder.

## Context

- [plan](../../plans/codemirror-ts-project-files.md)
- [issue #50](https://github.com/laudebugs/laudebugs/issues/50)

## Scope

**In scope:** the `links` option, the host's `realpath`, and forcing `preserveSymlinks` off.

**Out of scope:** adding links after the service is made.

## Target files

| File | Change |
|---|---|
| `packages/codemirror-ts/src/service.ts` | (change) `links`; the host resolves them in `realpath`, `fileExists`, `readFile`, snapshots and versions |
| `packages/codemirror-ts/test/links.test.ts` | (new) |
| `packages/codemirror-ts/README.md` | (change) |
| `.changeset/*.md` | (new) minor |

## Steps

- [x] Write a test with a pnpm layout and see it fail.
- [x] Check and store the links; resolve them in the host.
- [x] README, doc comments, changeset.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| A package linked into `node_modules`, importing a dependency only its real folder can see | Resolves |
| A folder link, and a file link | Both resolve |
| A link under a linked folder | The longest match wins |
| A folder link whose `package.json` is supplied only at the linked path | The package resolves |
| A file supplied only at a path under a link | Read there |
| A linked path with no `node_modules` part | Refused |
| `preserveSymlinks: true` in `compilerOptions` | Has no effect |
| A link to a link | Followed |
| Links in a circle, one into itself, or `a -> b` with `b/x -> a/x/y` | Refused when the service is made |
| A link or target that is not a D2 path | Refused |
| A link to nothing supplied | The import is unresolved; no error is thrown |
| A file added, then changed, at a real path | Found through the link, and the change seen |
| A document path under a link | Refused |
| Go to definition through a link | Names the real path |
| With a shared registry | Works |

## Acceptance criteria

The "Done when" of issue #50 for linked packages: a package reached through a link resolves its own dependencies from its real path.

## Tests

Vitest, in `test/links.test.ts`, one case per row.

## Verification

```sh
make check
make test
```

## Docs to update

README, doc comments.

## Risks and open questions

Resolution asks about many paths that do not exist; looking up links must cost little.

## Definition of done

- [x] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [x] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [x] `make check` and `make test` green
- [x] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added

## Implementation Record

2026-12-03. Built as planned, with one change from review: a file supplied only under a link counts as being at the real path, so that TypeScript loads each module once. Following stops after 40 links.

A throwaway Node script, not committed, gave the built package a types pack from a local buildanagent checkout (plan, section 2), with its `@types/node` named by real path in `globals`. The 226 TypeScript sources under its `packages/`, opened in one project, had no diagnostics with `links` and 279 without.
