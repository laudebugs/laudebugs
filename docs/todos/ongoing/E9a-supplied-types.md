# E9a: Type imports from files the application supplies

| Field | Value |
|---|---|
| ID | `E9a` |
| Status | `ongoing` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D6 |
| Depends on | E2b |
| ADRs | None |
| Branch | `feat/e9a-supplied-types` |
| PR title | `feat(codemirror-ts): type imports from files the application supplies` |
| Size | M |
| PR | — |

## Goal

Code that imports a package is typed from declaration files the application gives the service.

## Context

- [plan](../../plans/codemirror-ts-features.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `packages/codemirror-ts/src/service.ts` | `createTypeService({ files })` and `addFile(path, text)` for paths under `node_modules/`; `imports(): string[]`; sets `moduleResolution: Bundler`, without which TypeScript 5 with ES modules does not read a package's `package.json` |
| `packages/codemirror-ts/src/protocol.ts` | `addFile` and `imports` |
| `packages/codemirror-ts/src/serve.ts` | passes them on |
| `packages/codemirror-ts/src/client.ts` | `addFile()`, `imports()` |
| `packages/codemirror-ts/bench/check.mjs` | a supplied package |

## Steps

- [ ] Add files; TypeScript's default resolution finds them.
- [ ] Report the packages a document imports, so the application can decide what to add.
- [ ] Raise the protocol number (D9).

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| No types supplied | One clear error |
| A path outside `node_modules/` | Refused |
| Files added after the error | The error goes |
| A package typed through the `types` field of its `package.json` | Resolves |

## Acceptance criteria

No network request is made (a test checks).

## Tests

Vitest for the worker side and the sources; browser checks added to `bench/check.mjs`.

## Verification

```sh
make check
make test
pnpm --filter @laudebugs/codemirror-ts check:browser
```

## Release

A `minor` changeset.

## Docs to update

`packages/codemirror-ts/README.md`.

## Risks and open questions

None.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
