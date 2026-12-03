# E9b: Fetch types of third-party packages

| Field | Value |
|---|---|
| ID | `E9b` |
| Status | `ready` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D6 |
| Depends on | E9a |
| ADRs | None |
| Branch | `feat/e9b-fetched-types` |
| PR title | `feat(codemirror-ts): fetch types of third-party packages` |
| Size | M |
| PR | — |

## Goal

An application that opts in has types fetched for the packages its readers import.

## Context

- [plan](../../plans/codemirror-ts-features.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `packages/codemirror-ts/src/ata.ts` | (new, entry `./ata`) uses `@typescript/ata` with the application's `fetcher`, with a limit on size and count |
| `packages/codemirror-ts/package.json` | the entry; `@typescript/ata` as an optional peer dependency (0.9.8: MIT, no dependencies, about 3 KB gzipped) |

## Steps

- [ ] Get the owner's agreement and record it as an ADR first.
- [ ] Add the adapter and its limits.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| The entry not imported | No request, and nothing extra bundled |
| A fetch fails or is too large | An error; typing still works |

## Acceptance criteria

Tests with a fake fetch; nothing in CI reaches the CDN.

## Tests

Vitest with a fake fetch.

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

`@typescript/ata` calls fixed jsDelivr addresses, which learn the package names. Whether to offer this at all is the owner's decision.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
