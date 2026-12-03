# E4: Show signature and documentation beside suggestions

| Field | Value |
|---|---|
| ID | `E4` |
| Status | `ready` |
| Plan | [plan](../../plans/codemirror-ts-features.md), D5 |
| Depends on | E2 |
| ADRs | None |
| Branch | `feat/e4-completion-details` |
| PR title | `feat(codemirror-ts): show signature and documentation beside suggestions` |
| Size | M |
| PR | — |

## Goal

The selected suggestion shows its signature, documentation and tags, asked for only then.

## Context

- [plan](../../plans/codemirror-ts-features.md)

## Scope

**In scope:** the files below.

**Out of scope:** the blog.

## Target files

| File | Change |
|---|---|
| `src/service.ts`, `protocol.ts`, `client.ts` | a request for one entry's details |
| `src/extensions.ts` | CodeMirror's `info` for a completion; icons for every kind |

## Steps

- [ ] Add the details request.
- [ ] Render it as text, never as HTML.
- [ ] Drop details that arrive after the selection has moved.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Moving down the list quickly | No stale details; one request per shown entry at most |
| An entry with no documentation | Signature only |
| Documentation containing `<script>` | Shown as text |

## Acceptance criteria

Seen in the browser for a documented function; no request for entries never selected.

## Tests

Browser checks added to E1's script, plus Vitest for the worker side.

## Verification

```sh
make check
make test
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
