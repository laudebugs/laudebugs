# F3: Prove it on a linked project, and write the guide

| Field | Value |
|---|---|
| ID | `F3` |
| Status | `ready` |
| Plan | [plan](../../plans/codemirror-ts-project-files.md), D5, D6, D7 |
| Depends on | F2 |
| ADRs | None |
| Branch | `docs/f3-linked-project-check` |
| PR title | `docs(codemirror-ts): guide for projects with folders and links` |
| Size | S (under 200 changed lines) |
| PR | — |

## Goal

Someone with a project like buildanagent's can set the service up from the README, and we have seen it work on that project in a real browser.

## Context

- [plan](../../plans/codemirror-ts-project-files.md), section 2

## Scope

**In scope:** README section, a browser check with a folder and a link, a recorded run on a buildanagent types pack with its time in a browser.

**Out of scope:** changes to buildanagent.

## Target files

| File | Change |
|---|---|
| `packages/codemirror-ts/README.md` | (change) a project with folders and links; ambient types through `globals`; one group to share parsing; filtering completions |
| `packages/codemirror-ts/bench/check.mjs` | (change) a document in a folder that imports through a link |
| `docs/research/codemirror-ts-linked-project.md` | (new) what was run and measured |
| `docs/research/README.md` | (change) index row |

## Steps

- [ ] Add the browser check.
- [ ] Build a types pack from a local buildanagent checkout without changing it, and run its examples through `createTypeProject`.
- [ ] Serve that pack to a worker in headless Chrome; record time to ready, to the first error check and the worker's memory.
- [ ] Write the README section, run its code, write the research note.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Every example in the pack | No diagnostics through the published API |
| An introduced type error in one example | Reported |
| Two examples open in one group | Shared files are parsed once |

## Acceptance criteria

The examples of the pack have no diagnostics. The research note records commit, counts, times and what was not checked.

## Tests

The browser check in `bench/check.mjs`; the pack run is a recorded manual check, since it needs another repository.

## Verification

```sh
make check
make test
```

## Docs to update

README, research note, plan status and outcome.

## Risks and open questions

If the pack shows a gap the plan missed, record it and add a todo rather than widening this one.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
