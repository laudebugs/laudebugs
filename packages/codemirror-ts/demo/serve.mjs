// Bundles the demo and serves it on this machine: pnpm --filter @laudebugs/codemirror-ts demo
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { collectLibs } from '../dist/index.js';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'out');
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
await esbuild.build({
  entryPoints: [join(here, 'main.ts'), join(here, 'worker.ts')],
  outdir: out,
  bundle: true,
  format: 'esm',
  platform: 'browser',
  minify: true,
  logLevel: 'warning',
});
copyFileSync(join(here, 'index.html'), join(out, 'index.html'));
const libDir = dirname(createRequire(import.meta.url).resolve('typescript'));
const read = (name) => (existsSync(join(libDir, name)) ? readFileSync(join(libDir, name), 'utf8') : undefined);
writeFileSync(join(out, 'libs.json'), JSON.stringify(Object.fromEntries(collectLibs(['es2022'], read))));

const TYPES = { html: 'text/html', js: 'text/javascript', json: 'application/json' };
// PORT=0 picks a free port; the line printed below says which.
const server = createServer((request, response) => {
  const name = new URL(request.url, 'http://localhost').pathname.slice(1) || 'index.html';
  const file = join(out, name.replaceAll('/', ''));
  if (!existsSync(file)) return response.writeHead(404).end();
  response.writeHead(200, { 'content-type': `${TYPES[name.split('.').pop()] ?? 'text/plain'}; charset=utf-8` });
  response.end(readFileSync(file));
});
server.listen(Number(process.env.PORT ?? 4173), '127.0.0.1', () =>
  console.log(`demo at http://127.0.0.1:${server.address().port}`),
);
