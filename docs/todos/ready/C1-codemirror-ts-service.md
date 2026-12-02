# C1: The TypeScript service and library helper

| Field | Value |
|---|---|
| ID | `C1` |
| Status | `ready` |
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

**Out of scope:** publishing; the blog.

## Target files

| File | Change |
|---|---|
| `packages/codemirror-ts/package.json`, `tsconfig*.json`, `README.md` | (new) private ESM package; `typescript` as a peer dependency |
| `packages/codemirror-ts/src/service.ts` | (new) `createTypeService({ ts, libs, compilerOptions, fileName })` with `update`, `diagnostics`, `completions`, `hover` |
| `packages/codemirror-ts/src/libs.ts` | (new) `collectLibs(names, read)` |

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

The edge cases hold, and returned values survive `structuredClone`.

## Tests

Vitest in `packages/codemirror-ts/test/`, at least one per edge case.

## Verification

```sh
make check
make test
```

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
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
