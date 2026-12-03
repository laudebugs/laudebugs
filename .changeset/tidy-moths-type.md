---
'@laudebugs/codemirror-ts': minor
---

Types of packages: give `createTypeService` a `files` map, or call `addFile` on a service or client, with declaration and `package.json` files under `node_modules/`; `imports` lists the packages a source imports. Nothing is fetched. Imports now resolve as a bundler's do. The worker protocol changed, so the page and its worker script must be updated together.
