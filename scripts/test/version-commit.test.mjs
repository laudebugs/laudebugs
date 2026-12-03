import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileChanges } from '../version-commit.mjs';
import { parseRawDiff } from '../version-check.mjs';

test('edits and new files carry their contents; removed files are deletions', () => {
  const changes = parseRawDiff(
    ':100644 000000 a b D\t.changeset/a.md\n:100644 100644 a b M\tpackages/x/package.json\n:000000 100644 a b A\t.changeset/pre/a.md',
  );
  const result = fileChanges(changes, (path) => Buffer.from(`new ${path}`));
  assert.deepEqual(result.deletions, [{ path: '.changeset/a.md' }]);
  assert.deepEqual(
    result.additions.map(({ path, contents }) => [path, Buffer.from(contents, 'base64').toString()]),
    [
      ['packages/x/package.json', 'new packages/x/package.json'],
      ['.changeset/pre/a.md', 'new .changeset/pre/a.md'],
    ],
  );
});
