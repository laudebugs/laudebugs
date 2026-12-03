---
'@laudebugs/codemirror-ts': minor
---

A new `links` option of `createTypeService` and `createTypeProject` says which paths under `node_modules/` stand for others, as pnpm's links do: a linked package resolves its own dependencies from its real path. `preserveSymlinks` is now always off.
