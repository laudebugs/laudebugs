---
'@laudebugs/codemirror-ts': minor
---

Go to definition: Mod-click or F12 selects where a name is defined; for a name defined outside the source, its location is passed to `onDefinition`. Switch it off with `definition: false`. The service and client gain `definition()`. The worker protocol changed, so the page and its worker script must be updated together.
