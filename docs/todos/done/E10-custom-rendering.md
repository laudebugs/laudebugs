# E10: Let the application render suggestions and hover

| Field | Value |
|---|---|
| ID | `E10` |
| Status | `done` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D5 |
| Depends on | E4 |
| ADRs | None |
| Branch | `feat/e10-custom-rendering` |
| PR title | `feat(codemirror-ts): let the application render suggestions and hover` |
| Size | S (under 200 changed lines) |
| PR | #36 |

## Goal

An application can draw the hover and a suggestion's details its own way.

## Context

- [plan](../../plans/codemirror-ts-features.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `packages/codemirror-ts/src/extensions.ts` | `renderHover(hover): HTMLElement` and `renderDetails(details): HTMLElement` options |
| `packages/codemirror-ts/README.md` | an example |
| `packages/codemirror-ts/bench/check.mjs` | a custom hover drawn in the demo with `?render=custom` |
| `packages/codemirror-ts/demo/main.ts` | the `?render=custom` example |

## Steps

- [x] Add both options, defaulting to today's output.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| A renderer that throws | The default is shown and the error logged |

## Acceptance criteria

Both used in a test.

## Tests

Vitest, and the browser check.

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

2026-12-03. Built as described. A renderer is given only the answer, not the editor. Verified by Vitest, including a renderer that throws, and in headless Chrome with `?render=custom`.

Review found that a renderer returning no element would stop every tooltip in the editor; the default is drawn then too.
