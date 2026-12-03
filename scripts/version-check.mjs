#!/usr/bin/env node
// Checks that a version commit changes only what versioning changes, before a token with write access pushes it.
//   node scripts/version-check.mjs <base> <head>
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const MANIFEST = /^packages\/[^/]+\/package\.json$/;
const CHANGELOG = /^packages\/[^/]+\/CHANGELOG\.md$/;
const CHANGESET = /^\.changeset\/(?!README\.md$)[^/]+\.md$|^\.changeset\/pre\.json$/;
const VERSIONED = ['version', 'dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];

const rest = (text) => {
  const json = JSON.parse(text);
  for (const key of VERSIONED) delete json[key];
  return JSON.stringify(json);
};

/** `changes` are `{ status, path }` as `git diff --name-status` gives them; `show(rev, path)` returns a file. */
export function problems(changes, show) {
  const found = [];
  for (const { status, path } of changes) {
    if (CHANGESET.test(path)) continue;
    if (CHANGELOG.test(path) && status !== 'D') continue;
    if (MANIFEST.test(path) && status === 'M') {
      if (rest(show('base', path)) !== rest(show('head', path))) found.push(`${path}: more than versions changed`);
      continue;
    }
    found.push(`${path}: a version commit must not ${status === 'D' ? 'delete' : 'change'} this file`);
  }
  return found;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [base, head] = process.argv.slice(2);
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
  const changes = git('diff', '--name-status', '--no-renames', base, head)
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [status, path] = line.split('\t');
      return { status, path };
    });
  const found = problems(changes, (rev, path) => git('show', `${rev === 'base' ? base : head}:${path}`));
  for (const problem of found) console.error(problem);
  process.exit(found.length > 0 ? 1 : 0);
}
