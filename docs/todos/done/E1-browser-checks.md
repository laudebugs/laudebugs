# E1: Commit the browser checks, size budget and benchmark

| Field | Value |
|---|---|
| ID | `E1` |
| Status | `done` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D4, D7 |
| Depends on | C3 |
| ADRs | None |
| Branch | `feat/e1-browser-checks` |
| PR title | `test(codemirror-ts): commit the browser checks, size budget and benchmark` |
| Size | M |
| PR | #23 |

## Goal

The browser checks that were run by hand live in the repository and run in CI, the size budget is asserted, and one command prints timings and memory.

## Context

- [plan](../../plans/codemirror-ts-features.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `packages/codemirror-ts/bench/check.mjs` | (new) drives the demo in Chrome over the DevTools protocol, with no new runtime dependency |
| `packages/codemirror-ts/bench/browser.mjs` | (new) prints timings and worker memory |
| `packages/codemirror-ts/demo/main.ts` | `?editors=N` shows N editors |
| `packages/codemirror-ts/demo/serve.mjs` | prints the port it got; `PORT=0` picks a free one |
| `packages/codemirror-ts/test/size.test.ts` | (new) bundles the demo worker and fails above 1.1 MB gzipped |
| `packages/codemirror-ts/package.json` | `check:browser` and `bench:browser` scripts |
| `.github/workflows/ci.yml` | (changed) a job running `check:browser` on the Windows runner's Chrome, needed by `gate` |
| `.github/workflows/actions.lock` | relocked if an action is added |

## Steps

- [x] `check:browser` runs these checks, each named: the worker becomes ready; the wrong type in the demo is underlined; typing `total.` offers `toFixed`; typing further letters sends no further completion request; Escape closes the list and the page does not see the key; Escape with no list reaches the page; the underline goes once the code is fixed; hovering `total` shows `const total: number`; typing `/` opens no list; the console has no errors.
- [x] `bench:browser` prints: ready time; first and later completion; a completion asked during an error check on 300 lines; and the worker's heap, read over the protocol from the worker's own target (the page's memory figures leave workers out), with one and four editors.
- [x] Record the baseline in this file. CPU throttling does not slow a worker, so do not rely on it.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Chrome cannot be found | A message saying where it looked; non-zero exit |
| A check fails | Its name and what was seen; non-zero exit |
| The port is taken | `PORT=0` is used and the chosen port read back |

## Acceptance criteria

The CI job passes on Windows; the baseline is written down.

## Tests

The script is the test of the demo; `size.test.ts` is the budget. No timing is asserted.

## Verification

```sh
make check
make test
pnpm --filter @laudebugs/codemirror-ts check:browser
```

## Release

No changeset.

## Docs to update

`packages/codemirror-ts/README.md`, `docs/agents/commands.md`, `docs/agents/ci-and-release.md`.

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

2026-12-02. Built as described, with the browser helper in `bench/chrome.mjs`. Baseline on an Apple M1 Pro, served locally, headless Chrome, ready times as medians of five loads; heap and first completion single readings; the other completion times medians of nine:

| Editors | Workers ready | Page ready | Worker heap, all | 300 lines: first completion, later, during an error check |
|---|---|---|---|---|
| 1 | 313 ms | 419 ms | 11.9 MB | 15 ms, 4 ms, 12 ms |
| 4 | 498 ms | 635 ms | 47.7 MB | 22 ms, 4 ms, 12 ms |

With one editor, worker readiness (313 ms) is just over the plan's 300 ms target; page readiness, and four editors, are further over. The `browser` job passed on Windows. Review found that the underline check passed even with the linter disabled, and that a dead Chrome hung the run; both are fixed.
