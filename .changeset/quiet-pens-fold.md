---
'@laudebugs/codemirror-ts': minor
---

A source can sit in a folder and import files supplied at relative paths: `files`, `addFile`, `fileName` and the names given to a project or a group now take paths such as `examples/lib/check.ts`. A path with a part beginning with `~` is now refused, under `node_modules/` too. A document at the path of a supplied file starts with its text. `serve` no longer gives a new service an empty source before the page sends one, so a service of your own may be asked questions before its first `update`.
