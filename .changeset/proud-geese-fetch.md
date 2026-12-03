---
'@laudebugs/codemirror-ts': minor
---

Auto imports: with `typescript(client, { autoImport: true })`, suggestions include what the other files of a group export, and accepting one adds its import. `completions` takes `{ autoImport }` and `details` returns `edits`. The worker protocol changed, so the page and its worker script must be updated together.
