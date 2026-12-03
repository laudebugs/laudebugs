# Adopt the scaffold shape as a pnpm workspace

- **Status:** Done
- **Date:** 2026-12-02
- **Baseline:** `main` at `27082c3`, inspected 2026-12-02
- **Asked for by:** the owner
- **Builds on:** `laudebugs/scaffold` at `e6ef585`
- **Todos:** [P1](../todos/done/P1-adopt-scaffold.md), [P2](../todos/done/P2-fix-type-utilities.md)

## 1. Goal

The repo has the scaffold's shape (agent rules, one `Makefile`, `docs/` with a todo board, CI with a `gate` job) and its packages live in a pnpm workspace. `make check` and `make test` pass locally and in CI.

## 2. What the system did before

As of 2026-12-02: an Nx 18 workspace with npm `workspaces`, a pnpm lockfile, Angular 17, Jest, ESLint, Prettier and Husky. `CD.yaml` ran on every push to `main` with an npm token and pushed version tags; the `npm publish` line in `tools/scripts/publish.mjs` was commented out. `packages/types` held both `CHANGELOG.md` and `Changelog.md`, identical, which collide on a case-insensitive disk. On npm, `@laudebugs/types@0.2.1` contains only `package.json`, and `latest` is 0.1.0.

## 3. What others do

The shape is `laudebugs/scaffold`; no other sources were consulted.

## 4. Decisions

- **D1.** Keep only `packages/types`. The owner chose "Only types" over keeping the Angular stub library or all three projects on Nx (2026-12-02).
- **D2.** Remove publishing for now. The owner chose "Remove it for now" over setting up trusted publishing in this change (2026-12-02).
- **D3.** pnpm, `tsc`, Vitest and Biome, without Nx ([ADR 0002](../decisions/0002-pnpm-workspace-without-nx.md)).
- **D4.** `README.md` stays the profile page. Its blog link now points to `blog.laudebugs.me`; the old target, `blog.laudebugs.net`, answered 404 with an expired TLS certificate on 2026-12-02.

## 5. Order of work

[P1](../todos/done/P1-adopt-scaffold.md) makes the move. [P2](../todos/done/P2-fix-type-utilities.md) fixes the bugs found on the way and follows it.

## 6. Risks and open questions

- The first tests found bugs in the type utilities, older than this change; they were fixed as [P2](../todos/done/P2-fix-type-utilities.md).
- `SECURITY.md` asks for GitHub's private vulnerability reporting, which was switched off for this repository on 2026-12-02. Turning it on is a repository setting.
- Publishing: how, and whether to publish a fixed version of `@laudebugs/types`.
- The `NPM_TOKEN` repository secret is now unused; the owner can delete it.
- Branch protection (require `gate`) is a repository setting and is not changed here.
