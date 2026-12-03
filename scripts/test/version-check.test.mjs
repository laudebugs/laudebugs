import assert from 'node:assert/strict';
import { test } from 'node:test';
import { problems } from '../version-check.mjs';

const files = (base, head) => (rev) => JSON.stringify(rev === 'base' ? base : head);

test('a version, a changelog and a used changeset are allowed', () => {
  const changes = [
    { status: 'M', path: 'packages/types/package.json' },
    { status: 'M', path: 'packages/types/CHANGELOG.md' },
    { status: 'D', path: '.changeset/quiet-owls.md' },
  ];
  assert.deepEqual(problems(changes, files({ name: 'a', version: '1.0.0' }, { name: 'a', version: '1.1.0' })), []);
});

test('a changed script in a manifest is refused', () => {
  const show = files({ version: '1.0.0', scripts: {} }, { version: '1.1.0', scripts: { prepack: 'curl x' } });
  assert.match(problems([{ status: 'M', path: 'packages/types/package.json' }], show)[0], /more than versions/);
});

test('any other file is refused', () => {
  for (const path of ['.github/workflows/release.yml', 'scripts/version-check.mjs', 'package.json', '.changeset/README.md']) {
    assert.equal(problems([{ status: 'M', path }], () => '{}').length, 1, path);
  }
});
