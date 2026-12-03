# 0003. Publish from tags with npm trusted publishing

- **Status:** Superseded by [0004](0004-release-with-changesets-on-merge.md)
- **Date:** 2026-12-02
- **Plan:** [publishing.md](../plans/publishing.md)

## Context

The old pipeline was removed ([ADR 0002](0002-pnpm-workspace-without-nx.md)). On 2026-12-02 the owner set up npm trusted publishing for `@laudebugs/types` and `@laudebugs/codemirror-ts`.

## Decision

A pushed tag `<package folder>-v<version>` publishes that one package from `release.yml`, through the `release` environment, with an OIDC token and no stored secret. The version is edited by hand in a pull request.

## Consequences

- Merging publishes nothing; tagging is the release.
- Whoever can push to the repository can publish. The workflow's check that a tagged commit is on `main` catches mistakes only: a tag runs the workflow file of its own commit. Limiting the `release` environment to the release tags, with a required reviewer, is the real control, and is a repository setting.
- Versions and changelogs are kept by hand.

## Alternatives considered

- **Changesets with a version pull request**, as `buildanagent` does. More machinery than two small packages need.
- **Publish on every merge that raises a version.** A release would be a side effect of merging.
