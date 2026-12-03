# Fact-check: codemirror-ts on a linked project

Date: 2026-12-03 · Scope: the report in this folder · Legend: ✅ confirmed · ✏️ corrected · ⚠️ unverified · n/a not a factual claim

- **Totals:** 9 rows: 9 ✅ confirmed, 0 ✏️ corrected, 0 ⚠️ unverified, 0 not factual claims.

| # | Claim | Verdict | Source and reason |
|---|---|---|---|
| F3-1 | 594 files, 31 links, 7 examples, checkout `cd472f0f` | ✅ | counted from the pack the script wrote; `git log -1` of the checkout, 2026-12-03 |
| F3-2 | 6.8 MB as JSON, 1.38 MB gzipped | ✅ | printed by the browser run script, 2026-12-03 |
| F3-3 | 226 sources: 0 diagnostics with links, 279 without | ✅ | Node script over the built package, run after each F2 change, 2026-12-03 |
| F3-4 | 4 to 8 s and about 290 MB of heap with links | ✅ | the same script's runs with the pack's links first, 2026-12-03 |
| F3-5 | The browser times, the 90 MB heap, no diagnostics and no page errors | ✅ | output of three loads in headless Chrome 158.0.8127.89, `sysctl` for the processor, 2026-12-03 |
| F3-6 | The typed-in error was reported as 2322 | ✅ | the same output; it also reported 6133 for the unused name |
| F3-7 | 126 lines against 57 | ✅ | buildanagent `main` at `9b0de405` fetched with `gh api`; lines counted without blank and comment lines |
| F3-8 | The adapter's differences from the original | ✅ | read side by side |
| F3-9 | Definitions and other questions were not tried on this pack | ✅ | the browser script asks only for diagnostics and completions |
