# E1: Commit the browser checks and benchmark

| Field | Value |
|---|---|
| ID | `E1` |
| Status | `ready` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D4, D7 |
| Depends on | C3 |
| ADRs | None |
| Branch | `feat/e1-browser-checks` |
| PR title | `feat(codemirror-ts): commit the browser checks and benchmark` |
| Size | M |
| PR | — |

## Goal

The checks that were run by hand against the demo live in the repository, run in CI, and print timings and memory.

## Context

- [plan](../../plans/codemirror-ts-features.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `packages/codemirror-ts/bench/browser.mjs` | (new) drives the demo in Chrome over the DevTools protocol, with no new runtime dependency |
| `.github/workflows/ci.yml` | (changed) a job that runs the checks on the Windows runner's Chrome |
| `packages/codemirror-ts/package.json` | `check:browser` and `bench:browser` scripts |

## Steps

- [ ] Move the ten checks into the script, each with a name; exit non-zero on a failure.
- [ ] Print ready time, first and later completion times, and the page's memory with one and four editors.
- [ ] Record the baseline in this file.
- [ ] Add the CI job, find Chrome on the runner, and add it to `gate`.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Chrome cannot be found | A message saying where it looked; non-zero exit |
| A check fails | Its name and what was seen |
| The server port is taken | Picks another |

## Acceptance criteria

The job passes on Windows; the baseline numbers are written down.

## Tests

The script is the test. No timing is asserted.

## Verification

```sh
make check
make test
```

## Release

No changeset.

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
