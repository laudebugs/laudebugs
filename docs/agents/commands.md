# Commands

`make help` is the source of truth. CI runs the same targets, so green locally means green in CI.

| Command | What it runs |
|---|---|
| `make check` | `check-docs` + `check-code` |
| `make check-docs` | `scripts/check-todos.mjs` (board consistency), `scripts/check-doc-indexes.mjs` (every doc is indexed) |
| `make check-code` | `pnpm run lint` (Biome), `typecheck` and `build` in every package |
| `make test` | The repo script tests, then `pnpm run test` (Vitest) in every package |
| `make fmt` | `biome check --write .` |
| `make todos` | Prints the derived todo board |
| `make doctor` | Verifies required tools are installed |
| `make ci` | `check` + `test`: the whole fast lane |

## Pin tool versions in one place

Pin runtimes and package managers in a file CI also reads (`.nvmrc`, `rust-toolchain.toml`, `packageManager` in `package.json`), and have `make doctor` verify them.

Run `pnpm install` once in each new worktree. One package only: `pnpm --filter @laudebugs/types test`.
