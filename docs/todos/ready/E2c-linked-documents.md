# E2c: Let chosen documents import each other

| Field | Value |
|---|---|
| ID | `E2c` |
| Status | `ready` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D2 |
| Depends on | E2b |
| ADRs | None |
| Branch | `feat/e2c-linked-documents` |
| PR title | `feat(codemirror-ts): let chosen documents import each other` |
| Size | M |
| PR | — |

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
| `packages/codemirror-ts/src/service.ts` | several named files in one service |
| `packages/codemirror-ts/src/protocol.ts` | `open` takes a group and a file name |
| `packages/codemirror-ts/src/serve.ts` | one service per group |
| `packages/codemirror-ts/src/client.ts` | `open({ group, name })` |
| `packages/codemirror-ts/demo/main.ts` | one editor importing another |
| `packages/codemirror-ts/bench/check.mjs` | the import |

## Steps

- [ ] Documents of a group resolve `./name`.
- [ ] A change to one marks the others' errors out of date, and they are checked again when asked.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| `import { x } from './other'` | Resolves |
| A name used twice in a group | Refused |
| `declare global` in one | Seen only within its group |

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

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
