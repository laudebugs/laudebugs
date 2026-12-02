# Publishing from this workspace

- **Status:** In progress
- **Date:** 2026-12-02
- **Baseline:** `main` at `8ac3e60`, inspected 2026-12-02
- **Asked for by:** the owner
- **Builds on:** [adopt-scaffold](adopt-scaffold.md)
- **Todos:** [R1](../todos/ongoing/R1-release-workflow.md)

## 1. Goal

A tag publishes one package to npm with no stored token, and the published package holds its code.

## 2. What exists today

As of 2026-12-02: no release workflow. `@laudebugs/types` has 0.1.0, 0.2.0 and an empty 0.2.1 on npm. `@laudebugs/codemirror-ts` has the owner's placeholder, `0.0.0-bootstrap.0`, which `latest` points to.

## 3. What others do

npm's [trusted publishing](https://docs.npmjs.com/trusted-publishers) page, read 2026-12-02: it needs npm 11.5.1 and Node 22.14 or later and `id-token: write`, and a new publisher must publish within 2 days.

## 4. Decisions

- **D1.** Tags publish ([ADR 0003](../decisions/0003-publish-from-tags-with-trusted-publishing.md)).
- **D2.** `@laudebugs/types` goes out as 0.3.0, because the file layout changed since 0.1.0.

## 5. Order of work

[R1](../todos/ongoing/R1-release-workflow.md), then the first release of each package.

## 6. Risks and open questions

- Nothing has been published through the workflow yet.
- Both trusted publishers were set up on 2026-12-02 and must each publish within 2 days. `packages/codemirror-ts` does not exist yet, so its publisher may need to be added again.
- The trusted publishers were set up on npmjs.com by the owner; a session cannot read them, so the first publish is their first check.
- The `release` environment does not exist until it is created. Until the owner limits it to the release tags and adds a reviewer, anyone who can push to the repository can publish.
