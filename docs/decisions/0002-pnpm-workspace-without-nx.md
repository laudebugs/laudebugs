# 0002. A plain pnpm workspace, without Nx

- **Status:** Accepted (owner, 2026-12-02)
- **Date:** 2026-12-02
- **Amended:** 2026-12-02, publishing returned, as [ADR 0003](0003-publish-from-tags-with-trusted-publishing.md).
- **Plan:** [adopt-scaffold.md](../plans/adopt-scaffold.md)

## Context

The repo was an Nx 18 workspace with Angular 17 for one small TypeScript package, an Angular library that was still the generated stub, and a playground app that was still the Nx welcome page. The owner asked for the shape of `laudebugs/scaffold` as a pnpm workspace.

## Decision

pnpm workspaces and `pnpm -r` run the packages. TypeScript's compiler builds them, Vitest tests them and Biome lints and formats them. Only `@laudebugs/types` is kept. Nothing publishes from CI.

## Consequences

- No task cache or affected-only runs. With one small package this costs nothing noticeable.
- The Angular stub and the playground are gone from the tree; git history keeps them (last at `27082c3`).
- `@laudebugs/types` builds to CommonJS only, under `dist/`. 0.1.0 on npm had `index.js`, `index.mjs`, `index.d.ts` and `lib/` at the package root. Importing the package by name still works, with named imports from ES modules (tested); an import of a file inside 0.1.0 would break.
- Releasing needs new work before the next publish.

## Alternatives considered

- **Keep the Angular library without Nx.** It holds no feature yet.
- **Keep Nx on top of pnpm.** It would add an upgrade from Nx 18 and Angular 17 for no current need.
