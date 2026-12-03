# R2: Release with Changesets on merge

| Field | Value |
|---|---|
| ID | `R2` |
| Status | `ongoing` |
| Plan | [plan](../../plans/publishing.md), D3 |
| Depends on | R1 |
| ADRs | [0004](../../decisions/0004-release-with-changesets-on-merge.md) |
| Branch | `ci/r2-changesets` |
| PR title | `ci: release with Changesets when changes merge to main` |
| Size | M |
| PR | — |

## Goal

Merging a change with a changeset ends in a published, tagged version with no further step.

## Context

- [releasing](../../guides/releasing.md)

## Scope

**In scope:** Changesets, `release.yml`, its scripts and docs.

**Out of scope:** repository settings (the owner's).

## Target files

| File | Change |
|---|---|
| `.github/workflows/release.yml` | release on merge |
| `scripts/release-plan.mjs`, `scripts/version-check.mjs` | what is due; what a version commit may change |
| `.changeset/` | (new) |

## Steps

- [x] Add Changesets and the workflow.
- [x] Rehearse versioning and packing locally.
- [ ] The owner changes the repository settings.
- [ ] A first release goes through the workflow.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| A version commit that changes a package script | Refused |
| `main` without a required `gate` check | No auto-merge |
| A rerun after a partial publish | Published versions are skipped |

## Acceptance criteria

One release published by the workflow.

## Tests

`scripts/test/`.

## Verification

```sh
make check
make test
```

## Docs to update

`AGENTS.md`, `docs/agents/`, `docs/guides/releasing.md`.

## Risks and open questions

`RELEASE_PR_TOKEN` expires and must be renewed.

## Definition of done

- [x] Claimed: this file starts in `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` after the first release; Implementation Record added
