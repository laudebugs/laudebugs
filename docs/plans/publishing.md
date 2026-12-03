# Publishing from this workspace

- **Status:** In progress
- **Date:** 2026-12-02
- **Baseline:** `main` at `8ac3e60`, inspected 2026-12-02
- **Asked for by:** the owner
- **Builds on:** [adopt-scaffold](adopt-scaffold.md)
- **Todos:** [R1](../todos/done/R1-release-workflow.md), [R2](../todos/ongoing/R2-changesets.md)

## 1. Goal

Merging to `main` publishes changed packages to npm with no npm token, and the published packages hold their code.

## 2. What exists today

As of 2026-12-02: no release workflow. `@laudebugs/types` has 0.1.0, 0.2.0 and an empty 0.2.1 on npm. `@laudebugs/codemirror-ts` has the owner's placeholder, `0.0.0-bootstrap.0`, which `latest` points to.

## 3. What others do

npm's [trusted publishing](https://docs.npmjs.com/trusted-publishers) page, read 2026-12-02: it needs npm 11.5.1 and Node 22.14 or later and `id-token: write`, and a new publisher must publish within 2 days.

## 4. Decisions

- **D1.** Tags publish ([ADR 0003](../decisions/0003-publish-from-tags-with-trusted-publishing.md)). Replaced by D3.
- **D3.** Changesets, publishing on merge ([ADR 0004](../decisions/0004-release-with-changesets-on-merge.md)).
- **D2.** `@laudebugs/types` goes out as 0.3.0, because the file layout changed since 0.1.0.

## 5. Order of work

[R1](../todos/done/R1-release-workflow.md), then [R2](../todos/ongoing/R2-changesets.md).

## 6. Risks and open questions

- Nothing has been published through the Changesets workflow yet.
- Both trusted publishers were set up on 2026-12-02 and must each publish within 2 days. `packages/codemirror-ts` does not exist yet, so its publisher may need to be added again.
- The repository settings in [releasing](../guides/releasing.md) are the owner's.
- The unused `NPM_TOKEN` secret from the old pipeline still exists; the owner can revoke and delete it.
