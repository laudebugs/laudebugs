---
'@laudebugs/codemirror-ts': minor
---

`client.open()` gives another editor its own document on the same worker, and `typescript(client, options)` can switch off completions, errors and hover. Clients from `connect` have the new type `WorkerClient`; `TypeClient` itself is unchanged.
