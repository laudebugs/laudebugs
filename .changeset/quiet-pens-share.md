---
'@laudebugs/codemirror-ts': minor
---

One worker can hold several documents, and `createTypeService` takes a `registry` so that their services parse the libraries once. A completion or hover still waiting in the worker when the source changes now comes back empty. The page and its worker script must come from the same version.
