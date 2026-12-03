# C3: The CodeMirror extensions and a browser check

| Field | Value |
|---|---|
| ID | `C3` |
| Status | `done` |
| Plan | [plan](../../plans/codemirror-ts.md), D4, D5 |
| Depends on | C2 |
| ADRs | None |
| Branch | `feat/c3-codemirror-ts-extensions` |
| PR title | `feat(codemirror-ts): add completions, errors and hover to CodeMirror` |
| Size | M |
| PR | [#19](https://github.com/laudebugs/laudebugs/pull/19) |

## Goal

One function returns CodeMirror extensions for completions, error underlines and hover types, fed by the client.

## Context

- [plan](../../plans/codemirror-ts.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `packages/codemirror-ts/src/extensions.ts` | (new) `typescript(client)` |
| `packages/codemirror-ts/src/index.ts` | export `typescript` |
| `packages/codemirror-ts/package.json` | peer dependencies `@codemirror/state`, `@codemirror/view`, `@codemirror/autocomplete`, `@codemirror/lint`; a `demo` script; `esbuild` as a pinned dev dependency |
| `.changeset/<name>.md` | (new) `minor` for `@laudebugs/codemirror-ts` |
| `packages/codemirror-ts/demo/{index.html,main.ts,worker.ts,serve.mjs}` | (new) `pnpm --filter @laudebugs/codemirror-ts demo` bundles with esbuild, includes the ES2022 library text in the worker, and serves the page locally |

## Steps

- [x] Implement the completion source, linter and hover tooltip.
- [x] Drop replies that arrive for text that has since changed.
- [x] Ask once per word: give CodeMirror a `validFor` pattern, so further letters filter the list without a request.
- [x] Check for errors only after about 300 ms without typing.
- [x] Build the demo and check it in a real browser.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Typing faster than the worker replies | No underline or suggestion from stale text |
| Typing a whole word with suggestions open | One completion request |
| The worker is not ready yet | Typing works; results appear when it is |
| Escape with suggestions open | Closes them, and the key press does not reach the host page's handlers |

## Acceptance criteria

In a real browser the demo shows a completion, an error underline that clears when fixed, and a hover type, with no console errors.

## Tests

Vitest for the sources using `EditorState`; the browser check recorded in the PR.

## Verification

```sh
make check
make test
```

## Release

A `minor` changeset, which releases `0.1.0` (plan D8).

## Docs to update

`packages/codemirror-ts/README.md`, `docs/agents/layout.md`.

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

2026-12-02. Deviation from the sketch: the extensions have their own entry, `@laudebugs/codemirror-ts/codemirror`, so that a worker does not bundle CodeMirror. Checked in headless Chrome against the demo: ready in about 330 ms served locally; an error underlined and cleared once fixed; `total.` offered number methods, and typing on filtered the list with no further request; Escape closed the list without reaching the page, and reached it with no list open; hover showed `const total: number`; no console errors. The demo's worker was about 1.0 MB gzipped, TypeScript included. Review found that editors sharing a client got each other's answers, and that typing `/` opened the list; both are fixed. Left: a suggestion list may not open if a quote and a `-` or space are typed within CodeMirror's 100 ms delay, until the next letter. Not checked: a phone, a screen reader, Firefox or Safari.
