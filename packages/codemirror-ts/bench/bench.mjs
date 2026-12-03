// Prints how long the worker takes to start and answer, through a MessageChannel in this process. Run by hand with
// `pnpm --filter @laudebugs/codemirror-ts bench` before a release; nothing in CI times anything.
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import ts from 'typescript';
import { collectLibs, connect, createTypeService, serve } from '../dist/index.js';

const libDir = dirname(createRequire(import.meta.url).resolve('typescript'));
const read = (name) => (existsSync(join(libDir, name)) ? readFileSync(join(libDir, name), 'utf8') : undefined);
const block = (i) =>
  `type Item${i} = { id: number; tags: string[] };\nconst items${i}: Item${i}[] = [];\nexport const ids${i} = items${i}.map((x) => x.id);\n`;
const time = async (run) => {
  const start = performance.now();
  await run();
  return performance.now() - start;
};
const middle = (values) => [...values].sort((a, b) => a - b)[values.length >> 1];
const worst = (values) => Math.max(...values);

for (const names of [['es2022'], ['es2022', 'dom']]) {
  for (const blocks of [4, 100]) {
    const channel = new MessageChannel();
    serve(channel.port2, () => createTypeService({ ts, libs: collectLibs(names, read) }));
    const client = connect(channel.port1);
    const ready = await time(() => client.ready);
    const base = Array.from({ length: blocks }, (_, i) => block(i)).join('');
    const completions = [];
    const checks = [];
    for (let i = 0; i < 30; i++) {
      const source = `${base}ids0.${'x'.repeat(i % 4)}`;
      client.update(source);
      completions.push(await time(() => client.completions(source.length)));
      checks.push(await time(() => client.diagnostics()));
    }
    const ms = (value) => value.toFixed(1);
    console.log(
      `${names.join('+')}, ${blocks * 3} lines: ready ${ms(ready)} ms | first completion ${ms(completions[0])}, then median ${ms(middle(completions))}, worst ${ms(worst(completions.slice(1)))} | first error check ${ms(checks[0])}, then median ${ms(middle(checks))}, worst ${ms(worst(checks.slice(1)))}`,
    );
    client.dispose();
    channel.port1.close();
    channel.port2.close();
  }
}
