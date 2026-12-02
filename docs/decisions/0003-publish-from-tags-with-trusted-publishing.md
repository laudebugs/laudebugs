# 0003. Publish from tags with npm trusted publishing

- **Status:** Accepted (owner, 2026-12-02)
- **Date:** 2026-12-02
- **Plan:** [publishing.md](../plans/publishing.md)

## Context

The old pipeline was removed ([ADR 0002](0002-pnpm-workspace-without-nx.md)). On 2026-12-02 the owner set up npm trusted publishing for `@laudebugs/types` and `@laudebugs/codemirror-ts`.

## Decision

A pushed tag `<package folder>-v<version>` publishes that one package from `release.yml`, through the `release` environment, with an OIDC token and no stored secret. The version is edited by hand in a pull request.

## Consequences

- Merging publishes nothing; tagging is the release.
- Whoever can push a tag can publish a commit that is already on `main`.
- Versions and changelogs are kept by hand.

## Alternatives considered

- **Changesets with a version pull request**, as `buildanagent` does. More machinery than two small packages need.
- **Publish on every merge that raises a version.** A release would be a side effect of merging.
