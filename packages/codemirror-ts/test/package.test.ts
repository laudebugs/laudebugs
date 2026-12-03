import { execFileSync, execSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '..');
let dir: string;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'codemirror-ts-pack-'));
  // Packed as from a clean checkout: nothing is built beforehand.
  rmSync(join(root, 'dist'), { recursive: true, force: true });
  // Windows installs pnpm as a .cmd file, which only a shell can start.
  execSync(`pnpm pack --pack-destination "${dir}"`, { cwd: root, stdio: 'pipe' });
  const tarball = readdirSync(dir).find((name) => name.endsWith('.tgz'));
  if (!tarball) throw new Error('pnpm pack wrote no tarball');
  mkdirSync(join(dir, 'node_modules/@laudebugs/codemirror-ts'), { recursive: true });
  // Relative paths: some tars read the colon in a Windows drive letter as a remote host.
  execFileSync('tar', ['-xzf', tarball, '-C', 'node_modules/@laudebugs/codemirror-ts', '--strip-components=1'], {
    cwd: dir,
  });
}, 120_000);

afterAll(() => rmSync(dir, { recursive: true, force: true }));

it('offers the editor extensions from their own entry', () => {
  // Resolved by the package's own name, so through its exports, with CodeMirror installed beside it.
  const source = "import { typescript } from '@laudebugs/codemirror-ts/codemirror'; console.log(typeof typescript)";
  const shown = execFileSync(process.execPath, ['--input-type=module', '-e', source], { cwd: root, encoding: 'utf8' });
  expect(shown.trim()).toBe('function');
});

it('imports by name from a clean folder, without CodeMirror, and answers', () => {
  const typescript = pathToFileURL(createRequire(import.meta.url).resolve('typescript')).href;
  writeFileSync(
    join(dir, 'use.mjs'),
    `import ts from '${typescript}';
import { createTypeService } from '@laudebugs/codemirror-ts';
const service = createTypeService({ ts, libs: new Map([['lib.d.ts', 'interface Array<T> {} interface Boolean {} interface Function {} interface CallableFunction {} interface NewableFunction {} interface IArguments {} interface Number {} interface Object {} interface RegExp {} interface String {}']]) });
service.update("const n: number = 'x';");
console.log(service.diagnostics().map((d) => d.code).join());
`,
  );
  expect(execFileSync(process.execPath, ['use.mjs'], { cwd: dir, encoding: 'utf8' }).trim()).toBe('2322');
});
