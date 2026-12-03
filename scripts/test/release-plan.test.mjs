import assert from 'node:assert/strict';
import { test } from 'node:test';
import { distTag, releasePlan } from '../release-plan.mjs';

const pkg = (version, extra = {}) => ({ dir: 'types', pkg: { name: '@x/types', version, ...extra } });
const npm = (versions, latest) => async () => ({ versions, latest });

test('a version npm lacks is due', async () => {
  const plan = await releasePlan({ changesets: [], packages: [pkg('0.3.0')], registry: npm(['0.1.0'], '0.1.0') });
  assert.deepEqual(plan.packages, [{ dir: 'types', name: '@x/types', version: '0.3.0', distTag: 'latest' }]);
});

test('a published version and a private package are not due', async () => {
  const packages = [pkg('0.1.0'), pkg('9.0.0', { private: true })];
  const plan = await releasePlan({ changesets: [], packages, registry: npm(['0.1.0'], '0.1.0') });
  assert.deepEqual(plan.packages, []);
});

test('pending changesets are versioned before anything publishes', async () => {
  const plan = await releasePlan({ changesets: ['a.md'], packages: [pkg('0.3.0')], registry: npm([], undefined) });
  assert.deepEqual(plan, { needsVersion: true, packages: [] });
});

test('a prerelease goes to its own dist-tag and cannot call itself latest', () => {
  assert.equal(distTag('p', '0.1.0-alpha.0', '0.0.0-bootstrap.0'), 'alpha');
  assert.throws(() => distTag('p', '1.0.0-latest.0'), /cannot be a prerelease name/);
});

test('a release lower than latest is refused; one over a placeholder is not', () => {
  assert.throws(() => distTag('p', '0.3.0', '0.10.0'), /would move latest back/);
  assert.equal(distTag('p', '0.1.0', '0.0.0-bootstrap.0'), 'latest');
});

test('a malformed version is refused', () => {
  assert.throws(() => distTag('p', '1.0'), /not a version/);
});
