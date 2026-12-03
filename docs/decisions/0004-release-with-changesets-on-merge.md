# 0004. Release with Changesets when changes merge to main

- **Status:** Accepted (owner, 2026-12-02)
- **Date:** 2026-12-02
- **Amended:** 2026-12-02. `main` requires signed commits, so the version commit is made through the API and GitHub signs it.
- **Plan:** [publishing.md](../plans/publishing.md)
- **Supersedes:** [0003](0003-publish-from-tags-with-trusted-publishing.md)

## Context

The owner asked for publishing to be automatic when packages merge to `main`, chose Changesets, chose that publishing waits for no approval, and chose that the "Version packages" pull request merges itself (2026-12-02).

## Decision

A change carries a changeset. On `main`, the release workflow keeps a "Version packages" pull request open with auto-merge on; when it merges with no further changeset pending, every version npm lacks is published with trusted publishing and tagged. The design follows `buildanagent`'s release workflow, made smaller: no fixed version group.

## Consequences

- Nobody pushes release tags; tags are written after publishing.
- `main` must require the `gate` check, or auto-merge would merge before CI ran. The workflow refuses to turn auto-merge on without it.
- A fine-grained token, `RELEASE_PR_TOKEN`, with Contents and Pull requests write on this repository, is needed so that the version pull request runs CI and its merge starts a release. It must be renewed when it expires.
- With no reviewer on the `release` environment, whatever reaches `main` is published. Protecting `main` is the control.
- npm's trusted publishers are unchanged: `release.yml`, environment `release`.

## Alternatives considered

- **Merge the version pull request by hand.** No token, but each release needs a person.
- **Commit versions straight to `main`.** Nothing would check the version commit, and `main` could not require pull requests.
- **Tags ([0003](0003-publish-from-tags-with-trusted-publishing.md)).** Manual by design.
