# codemirror-ts: a shared worker, the missing features, and speed

- **Status:** Draft
- **Date:** 2026-12-02
- **Baseline:** `main` at `53ea072`, inspected 2026-12-02
- **Asked for by:** the owner
- **Builds on:** [codemirror-ts](codemirror-ts.md)
- **Todos:** [E1](../todos/ready/E1-browser-checks.md) to [E9](../todos/ready/E9-third-party-types.md)

## 1. Goal

`@laudebugs/codemirror-ts` offers everything `@valtown/codemirror-ts` offered and the features 0.1.0 left out, with several editors on a page sharing one TypeScript worker, and stays fast. We know it works when the browser checks pass for each feature and the measured targets in D4 are met.

## 2. What the system does today

As of 2026-12-02, 0.1.0 has completions, error underlines and hover, a Web Worker client, and one editor per client. Measured that day on an Apple M1 Pro with the published package:

| What | Result |
|---|---|
| Worker bundle, TypeScript 6.0.3 included (esbuild, minified) | 3.6 MB, 1.0 MB gzipped |
| ES2022 library files | about 50 KB gzipped |
| Node: loading the TypeScript module | about 170 ms |
| Node: first completion, which parses the libraries | about 115 ms |
| Node: later completions and error checks, tiny source | 5 ms or less |
| Node heap: the TypeScript module | about 8 MB |
| Node heap: the first service; each further service in the same process | about 11 MB; about 8 MB |
| A further service in a warm process | about 27 ms |

So most of the cost is starting. A page with several editors today starts one worker each. The browser can cache the script, but each worker loads TypeScript and parses the libraries again. Node figures stand in for the browser; none of the memory figures was measured in one.

### What `@valtown/codemirror-ts` offered

From its source (archived, last pushed 2025-09-18), read 2026-12-02:

| Feature | 0.1.0 | Todo |
|---|---|---|
| Completions, with type icons | yes (icons by kind) | E4 |
| Each suggestion's signature, documentation and tags beside the list | no | E4 |
| Completions that add an import (`includeCompletionsForModuleExports`, code actions) | no | E7 |
| Error underlines | yes | |
| Hover | yes | |
| Go to definition on Cmd or Ctrl click | no | E5 |
| Twoslash `// ^?` queries shown under the line | no | E6 |
| Several files, each editor naming its path | no | E2 |
| A worker | yes | |
| A hook on file updates, used to fetch types of imported packages (`@typescript/ata`) | no | E9 |

Not in that library, listed as missing in 0.1.0: parameter hints while typing a call (E8), and re-reading only the edited part of a file (E3).

## 3. Does WebAssembly make it faster?

Read and measured 2026-12-02.

- TypeScript 7 is the compiler and language service rewritten in Go. [7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) shipped without a programming interface. [7.1 Beta](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-beta/) adds a new one.
- [microsoft/TypeScript#64174](https://github.com/microsoft/TypeScript/pull/64174), merged 2026-10-29, adds a WebAssembly build that serves that interface or a language server, including in a browser. It marks the build and its host experimental, "may change without notice". It is on npm in development versions (`@typescript/typescript-wasip1-wasm`).
- Version `7.1.0-dev.20261202.1` of that file is 53.6 MB, **13.4 MB gzipped** (11.1 MB with Brotli at quality 9). Our whole worker is 1.0 MB gzipped.
- The new interface has completions, diagnostics and type and signature queries. I found no hover or go-to-definition call in its `async/api.d.ts`; the language server mode would have them, which means speaking that protocol and hosting its input and output in the browser.
- Microsoft reports the native compiler 8 to 12 times faster on full builds of large projects. No figure was found for completions on small files, and nothing here ran the WebAssembly build.
- Cloudflare's static assets limit a file to 25 MiB ([limits](https://developers.cloudflare.com/workers/platform/limits/), read 2026-11-26), so the blog could not serve that file as it is.

**Conclusion (opinion):** no, not now. Our delay is mostly downloading and starting, and a download about thirteen times larger makes that worse. WebAssembly could pay off for large projects. Look again when the interface is stable, if the compressed size comes down or users bring large code.

## 4. Decisions

- **D1. Stay on TypeScript 6's JavaScript language service** (section 3). The peer range stays below 7.
- **D2. One worker, many documents.** A client connects once and opens named documents; each editor takes a document. Documents share one TypeScript and one set of libraries, and can import each other. This replaces "one client and worker per editor".
- **D3. A dedicated worker per page, not a `SharedWorker` across tabs.** (Opinion: one page is where the cost is, and browser support for dedicated workers is the safer base.)
- **D4. Speed targets**, measured by hand with the bench and browser scripts on the same machine, never asserted in CI: ready within 600 ms served locally; a later completion within 20 ms on a 300-line document; each further document adds under 50 ms and under 5 MB.
- **D5. Features cost nothing until used.** Documentation, definitions and fixes are asked for only when the reader asks; every editor feature can be switched off.
- **D6. The package makes no network request.** Types of third-party packages come from files the application adds. Fetching them from a public CDN is an adapter the application opts into, with its own fetch function, because it tells that CDN which packages a reader typed.
- **D7. Every feature is checked in a real browser**, by a committed script that CI also runs.
- **D8. Versions.** Each feature todo adds a changeset: `minor` where it adds or changes the interface.

## 5. Order of work

| Todo | What | Depends on |
|---|---|---|
| [E1](../todos/ready/E1-browser-checks.md) | Browser checks and benchmark, committed; baseline numbers | C3 |
| [E2](../todos/ready/E2-shared-worker.md) | One worker, many documents | E1 |
| [E3](../todos/ready/E3-incremental-updates.md) | Send and re-read only what changed | E2 |
| [E4](../todos/ready/E4-completion-details.md) | Signature and documentation beside suggestions | E2 |
| [E5](../todos/ready/E5-go-to-definition.md) | Go to definition | E2 |
| [E6](../todos/ready/E6-twoslash.md) | Twoslash `^?` queries | E2 |
| [E7](../todos/ready/E7-auto-imports.md) | Completions that add an import, across documents | E4 |
| [E8](../todos/ready/E8-signature-help.md) | Parameter hints | E2 |
| [E9](../todos/ready/E9-third-party-types.md) | Types of third-party packages | E7 |

E4, E5, E6 and E8 do not depend on each other. The blog's own plan follows E2, so that it is built on shared workers.

## 6. Risks and open questions

- E2 changes the interface of 0.1.0. It is below 1.0, and nothing else uses it yet.
- Phones, Safari and Firefox are unchecked; E1 covers Chrome only. Checks on real devices need the owner.
- D6's adapter and which CDN it uses need the owner's agreement before E9.
- TypeScript 6 will age. D1 should be looked at again within a year (opinion).
