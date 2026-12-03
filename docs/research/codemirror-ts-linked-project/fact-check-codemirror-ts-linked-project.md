# Fact-check: codemirror-ts on a linked project

Date: 2026-12-03 · Scope: the report in this folder · Legend: ✅ confirmed · ✏️ corrected · ⚠️ unverified · n/a not a factual claim

- **Totals:** 10 rows: 8 ✅ confirmed, 2 ✏️ corrected, 0 ⚠️ unverified, 0 not factual claims.

| # | Claim | Verdict | Source and reason |
|---|---|---|---|
| F3-1 | 594 files, 31 links, 7 examples, checkout `cd472f0f` | ✅ | counted from the pack the script wrote; `git log -1` of the checkout, 2026-12-03 |
| F3-2 | 6.8 MB as JSON, 1.38 MB gzipped | ✅ | printed by the browser run script, 2026-12-03 |
| F3-3 | 235 sources, of which 226 under `packages/`: 0 diagnostics with links, 282 without | ✏️ | first written as all 226 with 279 without: the script had left out one script and 8 sources of dependencies (review); rerun over all 235, 2026-12-03 |
| F3-4 | 3 s and 292 MB of heap with links | ✏️ | first written as 4 to 8 s for the 226; the same rerun |
| F3-5 | The browser times, the 90 MB heap, no diagnostics and no page errors | ✅ | output of three loads in headless Chrome 158.0.8127.89 with the adapter as filed, `sysctl` for the processor, 2026-12-03 |
| F3-6 | The typed-in error was reported as 2322 | ✅ | the same output; it also reported 6133 for the unused name |
| F3-7 | 126 lines against 57 | ✅ | buildanagent `main` at `9b0de405` fetched with `gh api`; lines counted without blank and comment lines |
| F3-8 | The adapter's differences from the original | ✅ | read side by side |
| F3-9 | Definitions and other questions were not tried on this pack | ✅ | the browser script asks only for diagnostics and completions |
| F3-10 | The options the adapter drops need not be dropped | ✅ | the reviewer passed the pack's options unchanged and got no diagnostics; the package's code sets `lib`, `types` and `noEmit` |
