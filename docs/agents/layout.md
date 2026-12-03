# Layout

| Path | What it holds |
|---|---|
| `README.md` | The GitHub profile page. `github_banner.gif` sits beside it |
| `.changeset/` | Pending changesets and their config |
| `packages/` | The pnpm workspace: one folder per package; `types/` is `@laudebugs/types`, `codemirror-ts/` is `@laudebugs/codemirror-ts` |
| `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `biome.json`, `.nvmrc` | Workspace config: scripts, release-age rule, compiler and lint settings, Node version |
| `docs/` | Everything written down; see [docs/README.md](../README.md) |
| `scripts/` | Repo tooling: todo board check, doc-index check, worktree helpers |
| `.github/` | Workflows, dependabot, PR and issue templates |
| `.agents/skills/` | Skills; `.claude/skills` symlinks here |

## One home per concept

- One home per concept: search before writing a helper or a doc.
- A new top-level folder needs a row here and, if it is a design choice, an ADR.
