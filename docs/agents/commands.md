# Commands

`make help` is the source of truth. CI runs the same targets, so green locally means green in CI.

| Command | What it runs |
|---|---|
| `make check` | `check-docs` + `check-code` |
| `make check-docs` | `scripts/check-todos.mjs` (board consistency), `check-doc-indexes.mjs` (every doc is indexed), `check-fact-log.mjs` (fact-check logs add up) |
| `make check-code` | `pnpm run lint` (Biome), `typecheck` and `build` in every package |
| `make test` | The repo script tests, then `pnpm run test` (Vitest) in every package |
| `make fmt` | `biome check --write .` |
| `make todos` | Prints the derived todo board |
| `make doctor` | Checks that the required tools are installed, not their versions |
| `make ci` | `check` + `test`: the whole fast lane |

## Pin tool versions in one place

The Node version is in `.nvmrc`, which CI reads, and the pnpm version in `packageManager` in `package.json`. `make doctor` does not check versions.

`pnpm --filter @laudebugs/codemirror-ts check:browser` drives the demo in headless Chrome; CI runs it too. It looks for Chrome in the usual places, or at `CHROME_PATH`. `bench:browser` prints readiness, completion times and worker memory there; run it by hand to compare.

`pnpm --filter @laudebugs/codemirror-ts bench` prints start and answer times, measured in Node over a `MessageChannel`; run it by hand before a release.

Run `pnpm install` once in each new worktree. One package only: `pnpm --filter @laudebugs/types test`.
