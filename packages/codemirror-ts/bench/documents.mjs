// What each further document in one worker costs, measured in Node: `pnpm run build && node bench/documents.mjs`.
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { collectLibs, createTypeService } from '../dist/index.js';

setFlagsFromString('--expose-gc');
const gc = runInNewContext('gc');
const libDir = dirname(createRequire(import.meta.url).resolve('typescript'));
const read = (name) => (existsSync(join(libDir, name)) ? readFileSync(join(libDir, name), 'utf8') : undefined);
const libs = collectLibs(['es2022'], read);

const FURTHER = 8;
const source = (lines, n) =>
  Array.from({ length: lines / 4 }, (_, i) => {
    const name = `Item${n}_${i}`;
    return `type ${name} = { id: number; tags: string[] };\nconst list${i}: ${name}[] = [];\nexport const ids${i} = list${i}.map((x) => x.id);\n\n`;
  }).join('') + 'ids0.';

const heap = () => {
  gc();
  gc();
  return process.memoryUsage().heapUsed;
};

for (const lines of [20, 300]) {
  const registry = ts.createDocumentRegistry(true);
  const services = [];
  // As a worker would: make it, give it the source, answer a completion and check for errors.
  const open = (n) => {
    const text = source(lines, n);
    const service = createTypeService({ ts, libs, registry });
    service.update(text);
    service.completions(text.length);
    service.diagnostics();
    services.push(service);
  };
  open(0);
  open(1); // the first further document also warms the code that makes one
  const before = heap();
  const times = [];
  for (let n = 2; n < 2 + FURTHER; n++) {
    const start = performance.now();
    open(n);
    times.push(performance.now() - start);
  }
  const each = (heap() - before) / FURTHER / 1048576;
  times.sort((a, b) => a - b);
  console.log(
    `${lines} lines: each further document ${times[FURTHER >> 1].toFixed(0)} ms (median of ${FURTHER}), ${each.toFixed(1)} MB`,
  );
  for (const service of services) service.dispose();
}
