# E9a: Type imports from files the application supplies

| Field | Value |
|---|---|
| ID | `E9a` |
| Status | `done` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D6 |
| Depends on | E2b |
| ADRs | None |
| Branch | `feat/e9a-supplied-types` |
| PR title | `feat(codemirror-ts): type imports from files the application supplies` |
| Size | M |
| PR | #47 |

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

- [x] Add files; TypeScript's default resolution finds them.
- [x] Report the packages a document imports, so the application can decide what to add.
- [x] Raise the protocol number (D9).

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

- [x] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [x] Follows the applicable guidelines
- [x] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [x] `/writing-review` run on any prose
- [x] `make check` and `make test` green
- [x] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added

## Implementation Record

2026-12-03. Built as described, with these choices:

- Supplied files are not roots of the program, so only an import brings one in.
- After files are added, the next question makes the language service anew over the same parsed files, since the old one remembers where each import led. TypeScript's way to say so to a running service is not in its public interface. A first check after an addition took about 2 ms for a few lines with the ES2022 and DOM libraries, in Node.
- `moduleResolution: Bundler` is set where `module` allows it, so a `compilerOptions.module` such as CommonJS still works.
- `addFile` answers when the file is in, and marks the document, and its group, out of date. `addFile` and `imports` are optional on `TypeService`, `TypeProject` and `TypeClient`. The protocol is 9.

That no network request is made is tested by replacing `fetch` and `XMLHttpRequest`. Verified in headless Chrome: the error of a missing package goes once its types are supplied.

Review found no leak over repeated additions. `imports` now leaves out `node:` names, and adding a file's own text again marks nothing out of date.
