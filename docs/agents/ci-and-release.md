# CI and release

## Principles

- CI calls the same `make` targets developers run.
- **One aggregate gate job** (`gate`) is the only required status check in branch protection. Individual jobs can then change without editing the protection rule.
- Permissions default to `contents: read`; a job asks for more only when it needs it.
- Concurrency cancels superseded runs on a PR. Deploys are serialized and never cancelled.
- Every job has `timeout-minutes`.
- No retries in PR lanes: report flaky tests, do not hide them.
- Hangs are caught by the test runner's timeout, not by wall-clock assertions.

## Browser checks

The `browser` job runs `check:browser` of `codemirror-ts` in the Windows runner's own Chrome, and `gate` needs it. A test in `make test` holds the demo's worker to 1.1 MB gzipped. Nothing asserts a time.

## Runners

Every job runs on `windows-2025`, as the owner asked (2026-12-02). Steps use `bash`. Code that CI runs must work on Windows and on the Mac and Linux machines it is written on: join paths with `node:path`, and start `pnpm` through a shell.

## Supply chain

- Pin actions: `gh actions-lock` records each tag's commit in `.github/workflows/actions.lock`; the `lockfile` job in `ci.yml` verifies it.
- Dependabot weekly with a cooldown, and the same minimum release age in your package manager.
- Every audit or licence ignore carries a reason and a review date.
- Workflows that handle untrusted PR code use `pull_request_target` only to read, never to run PR code; pass PR fields through `env:`, never `${{ }}` inside `run:`.
- Build with no secrets; deploy from `main` with the secrets.

## Releases

Changesets and npm trusted publishing: pending changesets open an auto-merging "Version packages" pull request, and its merge publishes and tags. See [releasing](../guides/releasing.md) and [ADR 0004](../decisions/0004-release-with-changesets-on-merge.md).
