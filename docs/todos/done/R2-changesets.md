# R2: Release with Changesets on merge

| Field | Value |
|---|---|
| ID | `R2` |
| Status | `done` |
| Plan | [plan](../../plans/publishing.md), D3 |
| Depends on | R1 |
| ADRs | [0004](../../decisions/0004-release-with-changesets-on-merge.md) |
| Branch | `ci/r2-changesets` |
| PR title | `ci: release with Changesets when changes merge to main` |
| Size | M |
| PR | [#11](https://github.com/laudebugs/laudebugs/pull/11) |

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
- [x] The owner changes the repository settings.
- [x] A first release goes through the workflow.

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
- [x] Follows the applicable guidelines
- [x] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [x] `/writing-review` run on any prose
- [x] `make check` and `make test` green
- [x] Moved `ongoing/` -> `done/` after the first release; Implementation Record added

## Implementation Record

2026-12-02. First release through the workflow: the changeset for `@laudebugs/types` opened pull request #17, which merged itself once `gate` passed, and 0.4.0 was published and tagged. It needed one fix on the way ([#18](https://github.com/laudebugs/laudebugs/pull/18)): `main` requires signed commits, so the version commit is now made through the API.
