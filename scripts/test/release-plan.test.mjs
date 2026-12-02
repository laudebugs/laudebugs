import assert from 'node:assert/strict';
import { test } from 'node:test';
import { releasePlan } from '../release-plan.mjs';

const packages = {
  types: { name: '@x/types', version: '0.3.0' },
  'codemirror-ts': { name: '@x/codemirror-ts', version: '0.1.0-alpha.0' },
  secret: { name: '@x/secret', version: '1.0.0', private: true },
};
const read = (dir) => packages[dir];

test('a release goes to latest', () => {
  assert.deepEqual(releasePlan('types-v0.3.0', read), { name: '@x/types', version: '0.3.0', dist_tag: 'latest' });
});

test('a prerelease goes to its own dist-tag, never latest', () => {
  assert.equal(releasePlan('codemirror-ts-v0.1.0-alpha.0', read).dist_tag, 'alpha');
});

test('a prerelease cannot call itself latest', () => {
  const sneaky = () => ({ name: '@x/types', version: '1.0.0-latest.0' });
  assert.throws(() => releasePlan('types-v1.0.0-latest.0', sneaky), /cannot be a prerelease name/);
});

test('a release lower than latest is refused; a higher one, or one over a placeholder, is not', () => {
  assert.throws(() => releasePlan('types-v0.3.0', read, '0.10.0'), /would move latest back/);
  assert.equal(releasePlan('types-v0.3.0', read, '0.1.0').dist_tag, 'latest');
  assert.equal(releasePlan('types-v0.3.0', read, '0.0.0-bootstrap.0').dist_tag, 'latest');
});

test('a tag that disagrees with package.json is refused', () => {
  assert.throws(() => releasePlan('types-v0.4.0', read), /is at 0\.3\.0/);
});

test('a private or unknown package is refused', () => {
  assert.throws(() => releasePlan('secret-v1.0.0', read), /private/);
  assert.throws(() => releasePlan('nothing-v1.0.0', read), /no packages\/nothing/);
});

test('a malformed tag is refused', () => {
  for (const tag of ['types-0.3.0', 'v0.3.0', 'types-v0.3', '../types-v0.3.0', 'types-v0.3.0-1', '']) {
    assert.throws(() => releasePlan(tag, read), /is not <package folder>/, tag);
  }
});
