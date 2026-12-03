---
'@laudebugs/codemirror-ts': minor
---

Documents opened with `client.open({ group, name })` can import each other: give `serve` a `createProject` option that returns `createTypeProject(...)`. When one changes, the editors of the others check again; `client.onStale` says when. The worker protocol changed, so the page and its worker script must be updated together.
