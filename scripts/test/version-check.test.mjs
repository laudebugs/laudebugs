import assert from 'node:assert/strict';
import { test } from 'node:test';
import { problems } from '../version-check.mjs';

const files = (base, head) => (rev) => JSON.stringify(rev === 'base' ? base : head);

test('a version, a changelog and a used changeset are allowed', () => {
  const changes = [
    { status: 'M', mode: '100644', path: 'packages/types/package.json' },
    { status: 'M', mode: '100644', path: 'packages/types/CHANGELOG.md' },
    { status: 'D', mode: '000000', path: '.changeset/quiet-owls.md' },
    { status: 'A', mode: '100644', path: '.changeset/pre/quiet-owls.md' },
  ];
  assert.deepEqual(problems(changes, files({ name: 'a', version: '1.0.0' }, { name: 'a', version: '1.1.0' })), []);
});

test('a changed script in a manifest is refused', () => {
  const show = files({ version: '1.0.0', scripts: {} }, { version: '1.1.0', scripts: { prepack: 'curl x' } });
  assert.match(problems([{ status: 'M', mode: '100644', path: 'packages/types/package.json' }], show)[0], /more than versions/);
});

test('any other file is refused', () => {
  for (const path of ['.github/workflows/release.yml', 'scripts/version-check.mjs', 'package.json', '.changeset/README.md']) {
    assert.equal(problems([{ status: 'M', mode: '100644', path }], () => '{}').length, 1, path);
  }
});

test('a dependency may move to another version, but not appear or point elsewhere', () => {
  const change = [{ status: 'M', mode: '100644', path: 'packages/types/package.json' }];
  const run = (before, after) => problems(change, files({ peerDependencies: before }, { peerDependencies: after }));
  assert.deepEqual(run({ a: '^1.0.0' }, { a: '^1.1.0' }), []);
  assert.match(run({ a: '^1.0.0' }, { a: 'https://example.com/a.tgz' })[0], /not a version range/);
  assert.match(run({}, { a: '1.0.0' })[0], /added or removed/);
});

test('a symbolic link is refused', () => {
  const change = [{ status: 'M', mode: '120000', path: 'packages/types/CHANGELOG.md' }];
  assert.match(problems(change, () => '{}')[0], /not a regular file/);
});
