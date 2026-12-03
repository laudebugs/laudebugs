# C1: The TypeScript service and library helper

| Field | Value |
|---|---|
| ID | `C1` |
| Status | `ongoing` |
| Plan | [plan](../../plans/codemirror-ts.md), D2, D3, D6 |
| Depends on | P1 |
| ADRs | None |
| Branch | `feat/c1-codemirror-ts-service` |
| PR title | `feat(codemirror-ts): add the in-memory TypeScript service` |
| Size | M |
| PR | — |

## Goal

Given TypeScript, the library files and a source string, return diagnostics, completions and hover information as plain data.

## Context

- [plan](../../plans/codemirror-ts.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `packages/codemirror-ts/package.json`, `tsconfig*.json`, `README.md`, `LICENSE` | (new) public ESM package at `0.1.0-alpha.0`; `typescript` as a peer dependency |
| `packages/codemirror-ts/src/service.ts` | (new) `createTypeService({ ts, libs, globals, compilerOptions, fileName })` with `update`, `diagnostics`, `completions`, `hover` |
| `packages/codemirror-ts/src/libs.ts` | (new) `collectLibs(names, read)` |
| `packages/codemirror-ts/src/index.ts`, `exports` in `package.json` | (new) the public exports; C2 and C3 extend them |

## Steps

- [ ] Write the tests against the real TypeScript library files.
- [ ] Implement the host over a `Map`, then the three queries.
- [ ] Treat every source as a module, so top-level `await` type-checks.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| A syntax error and a type error | Both reported, with start and end offsets |
| `g.` after `g` is assigned an object | The object's members |
| A position with nothing to hover | `null` |
| A position outside the text after an edit | No exception; an empty result |
| `document` without the DOM library | Reported as unknown |

## Acceptance criteria

The edge cases hold, returned values survive `structuredClone`, and the packed package imports from a clean folder. After merge, npm's `alpha` tag names `0.1.0-alpha.0`.

## Tests

Vitest in `packages/codemirror-ts/test/`, at least one per edge case.

## Verification

```sh
make check
make test
```

## Release

No changeset: the package is added at `0.1.0-alpha.0`, which publishes as it is (plan D8). A changeset would change the version first.

## Docs to update

`packages/codemirror-ts/README.md`, `docs/agents/layout.md`.

## Risks and open questions

None.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Stays in `ongoing/` until npm's `alpha` tag is checked after the merge; then moved to `done/` with an Implementation Record
