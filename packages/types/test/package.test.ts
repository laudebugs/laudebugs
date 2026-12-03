// A published version of this package once held nothing but package.json, so this packs it as a clean checkout
// would, with nothing built beforehand, and loads what comes out.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const root = resolve(__dirname, '..');
let dir: string;
let installed: string;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'types-pack-'));
  rmSync(join(root, 'dist'), { recursive: true, force: true });
  // Windows installs pnpm as a .cmd file, which only a shell can start.
  execFileSync(`pnpm pack --pack-destination "${dir}"`, { cwd: root, stdio: 'pipe', shell: true });
  const tarball = readdirSync(dir).find((name) => name.endsWith('.tgz'));
  if (!tarball) throw new Error('pnpm pack wrote no tarball');
  installed = join(dir, 'node_modules', '@laudebugs', 'types');
  mkdirSync(installed, { recursive: true });
  // Relative paths: some tars read the colon in a Windows drive letter as a remote host.
  execFileSync('tar', ['-xzf', tarball, '-C', 'node_modules/@laudebugs/types', '--strip-components=1'], { cwd: dir });
}, 120_000);

afterAll(() => rmSync(dir, { recursive: true, force: true }));

const run = (file: string, source: string) => {
  writeFileSync(join(dir, file), source);
  return execFileSync(process.execPath, [file], { cwd: dir, encoding: 'utf8' }).trim();
};

describe('the packed package', () => {
  it('holds the entry point, its types and the readme', () => {
    expect(readdirSync(installed)).toEqual(expect.arrayContaining(['README.md', 'LICENSE', 'dist', 'package.json']));
    expect(readdirSync(join(installed, 'dist'))).toEqual(expect.arrayContaining(['index.js', 'index.d.ts', 'lib']));
  });

  it('loads with require', () => {
    expect(run('a.cjs', "console.log(Object.keys(require('@laudebugs/types')).sort().join())")).toBe(
      'filterKeys,getConstructorParams,getEnumValues',
    );
  });

  it('loads with named imports from an ES module', () => {
    const source = "import { getEnumValues } from '@laudebugs/types'; console.log(getEnumValues({ A: 'a' }).join())";
    expect(run('b.mjs', source)).toBe('a');
  });
});
