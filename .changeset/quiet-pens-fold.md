---
'@laudebugs/codemirror-ts': minor
---

A source can sit in a folder and import files supplied at any relative path: `files`, `addFile`, `fileName` and the names given to a project or a group now take paths such as `examples/lib/check.ts`. A document at the path of a supplied file starts with its text. Through a worker, a document is no longer given an empty source before the page sends one.
