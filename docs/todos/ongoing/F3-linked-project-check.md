# F3: Prove it on a linked project, and write the guide

| Field | Value |
|---|---|
| ID | `F3` |
| Status | `ongoing` |
| Plan | [plan](../../plans/codemirror-ts-project-files.md), D6, D7, D8 |
| Depends on | F2 |
| ADRs | None |
| Branch | `docs/f3-linked-project-check` |
| PR title | `docs(codemirror-ts): guide for projects with folders and links` |
| Size | M (200-400) |
| PR | — |

## Goal

Someone with a project like buildanagent's can set the service up from the README, and we have seen it work on that project in a real browser.

## Context

- [plan](../../plans/codemirror-ts-project-files.md), section 2

## Scope

**In scope:** README section, a browser check with a folder and a link, a throwaway adapter in a scratch folder in place of buildanagent's `type-service.ts`, and a recorded run of a buildanagent types pack with its time in a browser.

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
- [ ] Build a types pack from a local buildanagent checkout without changing it. Write the adapter, and open every `.ts` source that is not a declaration as a document of one `createTypeProject`.
- [ ] Serve that pack to a worker in headless Chrome; record time to ready, to the first error check and the worker's memory.
- [ ] Write the README section, run its code, write the research note.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Every non-declaration source of the pack | No diagnostics in total, through the published API |
| The same with no `links` | Diagnostics |
| An introduced type error in one example | Reported |
| A second example opened in the group | Its first check takes a small part of the first one's time; both times recorded |

## Acceptance criteria

The pack's sources have no diagnostics. The research note records commit, counts, times, the adapter's size and what it still has to do, and what was not checked.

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
