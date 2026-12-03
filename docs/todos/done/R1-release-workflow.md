# R1: The release workflow

| Field | Value |
|---|---|
| ID | `R1` |
| Status | `done` |
| Plan | [plan](../../plans/publishing.md), D1 and D2 |
| Depends on | P1 |
| ADRs | [0003](../../decisions/0003-publish-from-tags-with-trusted-publishing.md) |
| Branch | `ci/r1-release-workflow` |
| PR title | `ci: publish packages from version tags` |
| Size | M |
| PR | [#10](https://github.com/laudebugs/laudebugs/pull/10) |

## Goal

See the plan.

## Context

- [plan](../../plans/publishing.md)

## Scope

**In scope:** `release.yml`, the release plan script, the guide, `@laudebugs/types` 0.3.0.

**Out of scope:** pushing a release tag; the `codemirror-ts` package.

## Target files

| File | Change |
|---|---|
| `.github/workflows/release.yml` | (new) |
| `scripts/release-plan.mjs` | (new) tag to package, version and dist-tag |
| `docs/guides/releasing.md` | (new) |

## Steps

- [x] Write and test the tag rules.
- [x] Write the workflow and lock its actions.
- [x] Set `types` to 0.3.0.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| A tag that disagrees with `package.json` | Refused |
| A prerelease | Never `latest` |
| A tag on a commit that is not on `main` | Refused by the workflow |

## Acceptance criteria

The script tests pass, and a rehearsal run packs the package.

## Tests

`scripts/test/release-plan.test.mjs`.

## Verification

```sh
make check
make test
```

## Docs to update

`AGENTS.md`, `docs/agents/ci-and-release.md`.

## Risks and open questions

In the plan.

## Definition of done

- [ ] Claimed: no separate claim commit
- [x] Follows the applicable guidelines
- [x] Code review run (2026-12-02), with the new prose; findings and fixes in commit messages
- [ ] A separate writing review
- [x] `make check` and `make test` green
- [x] Moved to `done/`: the rehearsal run on `main` packed the package

## Implementation Record

2026-12-02. Built as described. A rehearsal on `main` passed on 2026-12-02. The tag design was then replaced by Changesets ([R2](../ongoing/R2-changesets.md)).
