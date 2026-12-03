import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileChanges, signedCommit } from '../version-commit.mjs';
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

const git = (...args) => {
  if (args[0] === 'rev-parse') return Buffer.from('base1\n');
  if (args[0] === 'diff') return Buffer.from(':100644 100644 a b M\tpackages/x/package.json\n');
  if (args[0] === 'log') return Buffer.from('chore(release): version packages\n');
  return Buffer.from('{}');
};

/** A gh that records its calls; `verified` and `lookup` choose what GitHub answers. */
function fakeGh({ verified = 'true', lookup = () => 'ok' } = {}) {
  const calls = [];
  const gh = (args) => {
    const line = args.join(' ');
    calls.push(line);
    if (line.includes('/git/ref/heads/')) return lookup(line);
    if (line.includes('graphql')) return JSON.stringify({ data: { createCommitOnBranch: { commit: { oid: 'new1' } } } });
    if (line.includes('/commits/new1')) return verified;
    return '';
  };
  return { gh, calls };
}

const run = (fake) => signedCommit({ base: 'b', head: 'h', branch: 'rel', repo: 'o/r' }, { git, gh: fake.gh });

test('commits on staging, moves the branch only to a signed commit, and removes staging', () => {
  const fake = fakeGh();
  assert.equal(run(fake), 'new1');
  const writes = fake.calls.filter((call) => / -X | graphql|git\/refs -f/.test(call));
  assert.match(writes[0], /PATCH repos\/o\/r\/git\/refs\/heads\/rel-staging -f sha=base1/);
  assert.match(writes[2], /PATCH repos\/o\/r\/git\/refs\/heads\/rel -f sha=new1/);
  assert.match(writes.at(-1), /DELETE .*rel-staging/);
});

test('an unsigned commit never reaches the branch, and staging is still removed', () => {
  const fake = fakeGh({ verified: 'false' });
  assert.throws(() => run(fake), /not signed/);
  assert.ok(!fake.calls.some((call) => call.includes('heads/rel -f sha=new1')));
  assert.match(fake.calls.at(-1), /DELETE .*rel-staging/);
});

test('a missing branch is created; another failure stops with its own message', () => {
  const missing = fakeGh({
    lookup() {
      throw new Error('gh api: Not Found (HTTP 404)');
    },
  });
  run(missing);
  assert.ok(missing.calls.some((call) => call.includes('ref=refs/heads/rel -f sha=new1')));
  const refused = fakeGh({
    lookup() {
      throw new Error('gh api: Bad credentials (HTTP 401)');
    },
  });
  assert.throws(() => run(refused), /Bad credentials/);
});
