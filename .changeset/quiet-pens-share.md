---
'@laudebugs/codemirror-ts': minor
---

`serve` can hold several documents in one worker (the client still uses one), and `createTypeService` takes a `registry` so that their services parse the libraries once. A completion or hover still waiting in the worker when the source changes now comes back empty. The page and its worker script must speak the same protocol, so update them together.
