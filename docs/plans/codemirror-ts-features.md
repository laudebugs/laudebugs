# codemirror-ts: one worker for many editors, the missing features, and speed

- **Status:** Done
- **Date:** 2026-12-02
- **Baseline:** `main` at `53ea072`, inspected 2026-12-02
- **Asked for by:** the owner
- **Builds on:** [codemirror-ts](codemirror-ts.md)
- **Todos:** [E1](../todos/done/E1-browser-checks.md), [E2a](../todos/done/E2a-documents-in-the-worker.md), [E2b](../todos/done/E2b-documents-in-the-editor.md), [E2c](../todos/done/E2c-linked-documents.md), [E3](../todos/done/E3-reparse-only-changes.md), [E4](../todos/done/E4-completion-details.md), [E5](../todos/done/E5-go-to-definition.md), [E6](../todos/done/E6-twoslash.md), [E7](../todos/done/E7-auto-imports.md), [E8](../todos/done/E8-signature-help.md), [E9a](../todos/done/E9a-supplied-types.md), [E10](../todos/done/E10-custom-rendering.md)

## 1. Goal

`@laudebugs/codemirror-ts` offers the editor features `@valtown/codemirror-ts` offered and those 0.1.0 left out, several editors on a page share one TypeScript worker, and it stays fast. We know it works when each feature passes its browser check and the targets in D4 are met.

## 2. What the system does today

As of 2026-12-02, 0.1.0 has completions, error underlines and hover, a Web Worker client, and one editor per client. A page with several editors starts one worker each: the browser can cache the script, but every worker evaluates TypeScript and parses the libraries again.

### Where the time goes

Measured 2026-12-02 on an Apple M1 Pro with TypeScript 6.0.3, by the author and a design review, with throwaway scripts that [E1](../todos/done/E1-browser-checks.md) replaces with committed ones.

| What | Result |
|---|---|
| Worker bundle (esbuild, minified) | 3.6 MB; 1.02 MB gzipped, 0.80 MB with Brotli |
| ES2022 library files | about 50 KB gzipped |
| Headless Chrome, served locally: worker ready | 210 to 240 ms |
| of which fetching, compiling and evaluating the script | 130 to 150 ms |
| First completion, which parses the libraries | about 70 ms |
| First error check; a later completion on a small source | about 5 ms each |
| Download of the gzipped worker, by arithmetic | about 0.8 s at 10 Mbit/s, about 5 s at 1.6 Mbit/s |

So on a real network readers wait mostly for the download; locally, for evaluating TypeScript. Trimming libraries saves at most about 25 ms. Minifying saves bytes but did not start faster.

### Several documents

Measured in Node by the design review, per further document:

| Design | 300 lines | 20 lines |
|---|---|---|
| One language service holding all documents | 36 to 48 ms, 1.8 MB | 9 ms, about 0.1 MB |
| A language service per document, sharing one `DocumentRegistry` | 39 to 44 ms, 5.3 MB | 10 ms, about 1 MB |
| Wholly separate services | 60 to 81 ms, 12.7 MB | not measured |

In one shared service, `declare global` in one document reaches all of them, libraries and compiler options cannot differ between documents, and editing one makes another's next error check start over (about 25 ms at 300 lines, against 0.1 ms with its own service). A registry shares parsed libraries between services whose `target` matches.

### What `@valtown/codemirror-ts` offered

From its source (archived, last pushed 2025-09-18), read 2026-12-02:

| Feature | 0.1.0 | Todo |
|---|---|---|
| Completions, with type icons | yes | E4 completes the icons |
| Each suggestion's signature beside the list; documentation and tags only through a custom renderer | no | E4 |
| Completions that add an import | no | E7 |
| Error underlines, hover, a worker | yes | |
| Custom rendering of completions and hover | no | E10 |
| Go to definition on Cmd or Ctrl click, with a custom handler | no | E5 |
| Twoslash `// ^?` queries | no | E6 |
| Several files, each editor naming its path | no | E2a, E2b; imports between them E2c |
| A hook on file updates, used to fetch types of imported packages | no | E9a takes files the application supplies; fetching them is not planned (the owner dropped it) |
| A filter on which editor updates are sent; adding its own worker methods | no | not planned (opinion: no user for them yet) |

Also missing from 0.1.0: parameter hints while typing a call (E8) and re-reading only the edited part of a file (E3, tried and not kept: it helps some sources and slows others).

## 3. Does WebAssembly make it faster?

Read and measured 2026-12-02.

- TypeScript 7 is the compiler and language service rewritten in Go. [7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) shipped without a programming interface. [7.1 Beta](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-beta/) adds a new one.
- [microsoft/TypeScript#64174](https://github.com/microsoft/TypeScript/pull/64174), merged 2026-10-29, adds a WebAssembly build that serves that interface or a language server, including in a browser. It marks the build and its host experimental, "may change without notice". It is on npm in development versions (`@typescript/typescript-wasip1-wasm`).
- Version `7.1.0-dev.20261202.1` of that file is 53.6 MB, **13.4 MB gzipped** (11.1 MB with Brotli at quality 9). Our whole worker is 1.0 MB gzipped.
- The new interface has completions, diagnostics and type and signature queries. Its `async/api.d.ts` has no hover or go-to-definition call; the language server mode would have them, which means speaking that protocol and hosting its input and output in the browser.
- Microsoft reports full builds of large projects [7.7 to 11.9 times faster](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/). No figure was found for completions on small files, and nothing here ran the WebAssembly build.
- Cloudflare's static assets limit a file to 25 MiB ([limits](https://developers.cloudflare.com/workers/platform/limits/), read 2026-11-26), so the blog could not serve that file as it is.

**Conclusion (opinion):** not now. Readers wait mostly for the download, and one thirteen times larger makes that worse. Look again once the interface is stable and either the download shrinks or users bring large projects.

## 4. Decisions

- **D1. Stay on TypeScript 6's JavaScript language service** (section 3). The peer range stays below 7.
- **D2. One worker, a language service per document, one shared `DocumentRegistry`.** `serve` calls the application's `create` once per document, and the application gives each service the same registry. `connect` still returns a client for a first document; `client.open()` returns another. Existing 0.1.0 code keeps working. Documents are isolated and cannot import each other until E2c.
- **D3. A dedicated worker per page, not a `SharedWorker` across tabs** (opinion: the cost is within a page).
- **D4. Speed and size targets.** CI asserts size, which does not vary: the demo's worker stays at most 1.1 MB gzipped. Timings are measured by hand with [E1](../todos/done/E1-browser-checks.md)'s script on the same machine and never asserted: ready within 300 ms served locally; a later completion within 20 ms on 300 lines; a completion asked during an error check on 300 lines within 60 ms; each further document under 20 ms and 1.5 MB at 20 lines, under 60 ms and 6 MB at 300.
- **D5. Features cost nothing until used, and each can be switched off** in `typescript(client, options)`. Details and definitions are asked for only when the reader asks. Anything that writes imports is off until switched on.
- **D6. The package makes no network request.** Types of third-party packages come from files the application adds. Fetching them from a public CDN was planned as an opt-in entry and dropped by the owner on 2026-12-02, since it would tell that CDN which packages a reader typed.
- **D7. Every feature is checked in a real browser**, by a committed script that CI also runs, and works from the keyboard.
- **D8. Versions.** Each feature adds a changeset, `minor` where it adds to the interface.
- **D9. The worker says which protocol it speaks** when it reports ready, and a client refuses another, since a cached worker can meet a newer page. Every change to the messages raises the number, and the worker rejects a question it does not know.

## 5. Order of work

| Todo | What | Depends on |
|---|---|---|
| E1 | Browser checks, size budget and benchmark | C3 |
| E2a | Documents in the service, protocol and worker | E1 |
| E2b | Documents in the client, extensions and demo | E2a |
| E6 | Twoslash queries | E2b |
| E4 | Signature and documentation beside suggestions | E2b |
| E8 | Parameter hints | E2b |
| E5 | Go to definition | E2b |
| E10 | Custom rendering | E4 |
| E3 | Reparse only what changed (small, optional) | E2b |
| E2c | Documents that can import each other | E2b |
| E7 | Suggestions that add imports | E2c, E4 |
| E9a | Types from files the application supplies | E2b |

The order of the table is the order of work (opinion: twoslash is the most useful to a blog). The blog's own plan follows E2b. E2c, E7 and E9a give the blog nothing while its examples may not import.

## 6. Risks and open questions

- A long error check blocks completions: about 200 ms at 2,000 lines. Cancelling it needs `SharedArrayBuffer` and a cross-origin isolated page, which this plan does not require.
- Readers on slow networks wait for the download. The largest remedy is for a page to start the worker before it is needed, when idle or when an editor nears the screen; that is the application's, so the README says it.
- Phones, Safari and Firefox are unchecked; the committed checks drive Chrome. Real devices need the owner.
- TypeScript 6 will age. D1 should be looked at again within a year (opinion).

## 7. Approval

2026-12-02. The owner's words: "We can drop e9b. The rest of the plan is approved."

## 8. Outcome

2026-12-03. Every todo is merged. E1, E2a, E2b, E2c, E4, E5, E6, E7, E8, E9a and E10 shipped; E3 was built, measured and not kept, since it helped some sources and slowed others. The last release, 0.11.0, has every shipped feature. The worker protocol went from 1 to 9.

All the targets of D4 are met. Timings were measured at `f44cd99` on the same Apple M1 Pro; CI asserts the size.

| Target | Limit | Measured |
|---|---|---|
| Ready, served locally, one editor and four | 300 ms | 274 ms, 260 ms |
| A later completion, 300 lines | 20 ms | 3 ms |
| A completion asked during an error check, 300 lines | 60 ms | 8-9 ms |
| Each further document, 20 lines | 20 ms, 1.5 MB | 4 ms, 0.9 MB |
| Each further document, 300 lines | 60 ms, 6 MB | 13 ms, 3.0 MB |
| The demo's worker, gzipped | 1,100,000 bytes | 1,031,095 bytes |

Ready times are medians of five loads in one run, and are close enough to the limit to vary around it: E2b saw 275 to 333 ms across runs.

Browser checks pass in headless Chrome, locally on macOS and in CI on Windows. Phones, Safari and Firefox remain unchecked (section 6).
