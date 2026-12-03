# E9: Type imports of third-party packages

| Field | Value |
|---|---|
| ID | `E9` |
| Status | `ready` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D6 |
| Depends on | E7 |
| ADRs | None |
| Branch | `feat/e9-third-party-types` |
| PR title | `feat(codemirror-ts): type imports of third-party packages` |
| Size | L: split before starting (E9a files from the application, E9b the fetching adapter) |
| PR | — |

## Goal

Code that imports a package can be typed, from files the application supplies or, if it opts in, fetched.

## Context

- [plan](../../plans/codemirror-ts-features.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `src/service.ts`, `protocol.ts` | declaration files added at run time |
| `src/ata.ts` | (new, separate entry) an adapter over `@typescript/ata` taking the application's fetch |

## Steps

- [ ] Let the application add declaration files under `node_modules/`.
- [ ] Report which packages are imported, so the application can decide.
- [ ] With the owner's agreement, add the adapter, with a size limit.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| An import with no types supplied | One clear error |
| The adapter not used | No network request at all |
| A fetch that fails or is too large | An error; typing still works |

## Acceptance criteria

A test shows no request is made without the adapter.

## Tests

Vitest with a fake fetch; browser check with supplied files.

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

D6: which CDN, and whether to offer the adapter at all, are the owner's.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
