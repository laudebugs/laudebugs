import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { expect, it } from 'vitest';

// The demo's worker script, TypeScript and this package, bundled as the demo bundles it. It is most of what a reader
// downloads before the first suggestion; the libraries in libs.json are not counted.
// Size does not vary from run to run, so unlike a time it can be held to.
const LIMIT = 1_100_000;

it('keeps the worker small enough to download', async () => {
  const root = resolve(import.meta.dirname, '..');
  const result = await build({
    entryPoints: [join(root, 'demo/worker.ts')],
    bundle: true,
    format: 'esm',
    platform: 'browser',
    minify: true,
    write: false,
    logLevel: 'silent',
  });
  const size = gzipSync(result.outputFiles[0]?.contents as Uint8Array, { level: 9 }).length;
  expect(size).toBeGreaterThan(500_000);
  expect(size, `the worker is ${size} bytes gzipped`).toBeLessThanOrEqual(LIMIT);
});
