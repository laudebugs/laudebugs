---
'@laudebugs/codemirror-ts': minor
---

`client.open()` gives another editor its own document on the same worker, and `typescript(client, options)` can switch off completions, errors and hover. A `TypeClient` you implement yourself now needs `open`.
