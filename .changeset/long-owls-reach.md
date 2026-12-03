---
'@laudebugs/codemirror-ts': minor
---

A new `links` option of `createTypeService` and `createTypeProject` maps paths with a `node_modules` part to the paths they lead to, as pnpm's links do, so a linked package resolves its own dependencies from its real folder. The service now always turns `preserveSymlinks` off.
