// Timings and worker memory in headless Chrome, served from this machine:
// `pnpm --filter @laudebugs/codemirror-ts bench:browser`. Run by hand on one machine to compare; nothing asserts them.
import { loadDemo, openBrowser, serveDemo, sleep } from './chrome.mjs';

const RUNS = 5;
const middle = (values) => [...values].sort((a, b) => a - b)[values.length >> 1];
const ms = (value) => `${value.toFixed(0)} ms`;
const mb = (bytes) => `${(bytes / 1048576).toFixed(1)} MB`;

// Run in the page, against the first editor's client: 300 lines, then the questions a reader's typing would ask.
const QUESTIONS = `(async () => {
  const block = (i) => 'type Item' + i + ' = { id: number; tags: string[] };\\nconst items' + i + ': Item' + i + '[] = [];\\nexport const ids' + i + ' = items' + i + '.map((x) => x.id);\\n';
  const source = Array.from({ length: 100 }, (_, i) => block(i)).join('') + 'ids0.';
  const time = async (run) => { const start = performance.now(); await run(); return performance.now() - start; };
  client.update(source);
  const first = await time(() => client.completions(source.length));
  const later = [];
  const during = [];
  for (let i = 1; i <= 9; i++) {
    client.update(source + 'x'.repeat(i % 3));
    later.push(await time(() => client.completions(source.length + (i % 3))));
    client.update(source + ' '.repeat(i));
    const check = client.diagnostics();
    await new Promise((resolve) => setTimeout(resolve, 1));
    during.push(await time(() => client.completions(source.length)));
    await check;
  }
  const middle = (v) => [...v].sort((a, b) => a - b)[v.length >> 1];
  return { first, later: middle(later), during: middle(during) };
})()`;

const demo = await serveDemo();
const browser = await openBrowser();
try {
  for (const editors of [1, 4]) {
    const ready = [];
    for (let run = 0; run < RUNS; run++) {
      await browser.send('Page.navigate', { url: 'about:blank' });
      const page = await loadDemo(browser, `${demo.url}/?editors=${editors}`);
      ready.push({ page, workers: await browser.evaluate('window.readyMs') });
    }
    await sleep(1500);
    const heaps = await browser.workerHeaps();
    const asked = await browser.evaluate(QUESTIONS);
    console.log(
      `${editors} editor(s), ${heaps.length} worker(s): workers ready ${ms(middle(ready.map((r) => r.workers)))}, page ready ${ms(middle(ready.map((r) => r.page)))} (medians of ${RUNS}) | worker heap ${mb(heaps.reduce((a, b) => a + b, 0))} in all | 300 lines: first completion ${ms(asked.first)}, later ${ms(asked.later)}, during an error check ${ms(asked.during)}`,
    );
  }
} finally {
  await browser.close();
  demo.stop();
}
