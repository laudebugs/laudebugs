# P2: Fix DeepPartial and three helpers

| Field | Value |
|---|---|
| ID | `P2` |
| Status | `done` |
| Plan | [plan](../../plans/adopt-scaffold.md), section 6 |
| Depends on | P1 |
| ADRs | None |
| Branch | `fix/p2-type-utilities` |
| PR title | `fix(types): make DeepPartial partial and correct the helper types` |
| Size | S |
| PR | — |

## Goal

The utilities in `@laudebugs/types` do what their names say.

## Context

Found 2026-12-02 while adding the first tests. The behaviour predates the restructure.

## Scope

**In scope:** `packages/types/src/lib/` and its tests.

**Out of scope:** publishing.

## Target files

| File | Change |
|---|---|
| `packages/types/src/lib/deep-partial.ts` | The mapped type lacks `?`, so `DeepPartial<{ a: { b: number } }>` still requires `a` |
| `packages/types/src/lib/filtered-keys.ts` | The return type picks keys whose values extend `RegExp`; the function filters key names |
| `packages/types/src/lib/get-enum-values.ts` | For a numeric enum it returns the names as well as the numbers |
| `packages/types/src/lib/get-constructor-params.ts` | It reads the first parentheses in the class's source, so a method declared before the constructor wins |

## Steps

- [x] Write a failing test for each.
- [x] Fix each, and update the README tables.
- [x] Version number: the session picked a minor release (0.4.0) while finishing all remaining tasks as the owner asked; the owner did not pick it.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| `DeepPartial<{ a: { b: number } }>` given `{}` | Type-checks |
| A numeric enum | Only its numbers |
| A class with a method before its constructor | The constructor's parameters |

## Acceptance criteria

The new tests fail without the fixes and pass with them.

## Tests

`packages/types/test/`.

## Verification

```sh
make check
make test
```

## Docs to update

`packages/types/README.md`.

## Risks and open questions

The version number.

## Definition of done

- [x] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [x] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [x] `make check` and `make test` green
- [x] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added

## Implementation Record

2026-12-02. All four utilities fixed with tests that failed before (three at run time, five type errors). The owner asked for all remaining tasks to be finished; the version is a `minor` changeset, so `@laudebugs/types` 0.4.0, because the `DeepPartial` and `filterKeys` types change what compiles. Reviewed twice on Sonnet; the second round found that an escaped slash in a regular expression read as a comment, which is fixed. `getConstructorParams` can still be misled by a regular expression holding quotes, backticks, brackets or `/*`, or by nested template literals; these are documented, not fixed.
