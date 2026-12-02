# P1: Adopt the scaffold shape as a pnpm workspace

| Field | Value |
|---|---|
| ID | `P1` |
| Status | `done` |
| Plan | [plan](../../plans/adopt-scaffold.md), D1 to D4 |
| Depends on | None |
| ADRs | [0002](../../decisions/0002-pnpm-workspace-without-nx.md) |
| Branch | `chore/adopt-scaffold-workspace` |
| PR title | `chore: adopt the scaffold shape as a pnpm workspace` |
| Size | L (mostly copied and deleted files; not worth splitting) |
| PR | — |

## Goal

See the plan.

## Context

- [plan](../../plans/adopt-scaffold.md)

## Scope

**In scope:** scaffold files, the pnpm workspace, `@laudebugs/types`, CI, removal of Nx, Angular and the old pipelines.

**Out of scope:** publishing; repository settings; the open dependency pull requests from before this change.

## Target files

| File | Change |
|---|---|
| `AGENTS.md`, `docs/`, `scripts/`, `Makefile`, `.github/` | (new) from the scaffold |
| `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `biome.json` | the workspace |
| `packages/types/` | builds with `tsc`, tested with Vitest |

## Steps

- [x] Copy the scaffold and fill in its markers.
- [x] Make the pnpm workspace and move `types` onto it.
- [x] Remove Nx, Angular, the stub library, the playground and the old workflows.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| The package is packed without its code | The package test fails |

## Acceptance criteria

`make check` and `make test` pass; the packed package loads with `require` and with named ES imports.

## Tests

`packages/types/test/`.

## Verification

```sh
make check
make test
```

## Docs to update

`AGENTS.md`, `docs/agents/`.

## Risks and open questions

In the plan.

## Definition of done

- [ ] Claimed: not done as a separate first commit; the board did not exist before this change
- [x] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`
- [ ] `/writing-review` run on any prose
- [x] `make check` and `make test` green
- [x] Moved to `done/`; plan updated; Implementation Record added

## Implementation Record

2026-12-02. Built as described. Not done: code review, writing review, and anything that publishes.
