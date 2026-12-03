#!/usr/bin/env node
// Checks that a version commit changes only what versioning changes, before a token with write access recreates it through the API.
//   node scripts/version-check.mjs <base> <head>
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const MANIFEST = /^packages\/[^/]+\/package\.json$/;
const CHANGELOG = /^packages\/[^/]+\/CHANGELOG\.md$/;
// In prerelease mode Changesets moves used changesets into .changeset/pre/.
const CHANGESET = /^\.changeset\/(?!README\.md$)(pre\/)?[^/]+\.md$|^\.changeset\/pre\.json$/;
const VERSIONED = ['version', 'dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];

// An exact version or a simple range. A URL, a path or a git reference is not something versioning writes.
const RANGE = /^(workspace:)?[\^~]?(\*|\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?)$|^workspace:[\^~*]$/;
const DEPENDENCIES = VERSIONED.filter((key) => key !== 'version');

const manifestProblem = (before, after) => {
  const [a, b] = [before, after].map((text) => JSON.parse(text));
  for (const key of DEPENDENCIES) {
    const [old, now] = [a[key] ?? {}, b[key] ?? {}];
    if (Object.keys(old).sort().join() !== Object.keys(now).sort().join()) return `${key}: dependencies added or removed`;
    for (const name of Object.keys(now)) {
      if (now[name] !== old[name] && !RANGE.test(now[name])) return `${key}.${name}: "${now[name]}" is not a version range`;
    }
  }
  for (const json of [a, b]) for (const key of VERSIONED) delete json[key];
  return JSON.stringify(a) === JSON.stringify(b) ? undefined : 'more than versions changed';
};

/**
 * `changes` are `{ status, mode, path }` as `git diff --raw` gives them, with the file's new mode;
 * `show(rev, path)` returns a file.
 */
export function problems(changes, show) {
  const found = [];
  for (const { status, mode, path } of changes) {
    if (status !== 'D' && mode !== '100644') {
      found.push(`${path}: not a regular file (mode ${mode})`);
      continue;
    }
    if (CHANGESET.test(path)) continue;
    if (CHANGELOG.test(path) && status !== 'D') continue;
    if (MANIFEST.test(path) && status === 'M') {
      const problem = manifestProblem(show('base', path), show('head', path));
      if (problem) found.push(`${path}: ${problem}`);
      continue;
    }
    found.push(`${path}: a version commit must not ${status === 'D' ? 'delete' : 'change'} this file`);
  }
  return found;
}

/** The entries of `git diff --raw --no-renames`, each line ":100644 100644 <old> <new> M<tab>path". */
export function parseRawDiff(text) {
  return text
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [meta, path] = line.split('\t');
      const [, mode, , , status] = meta.split(' ');
      return { status, mode, path };
    });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [base, head] = process.argv.slice(2);
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
  const changes = parseRawDiff(git('diff', '--raw', '--no-renames', base, head));
  const found = problems(changes, (rev, path) => git('show', `${rev === 'base' ? base : head}:${path}`));
  for (const problem of found) console.error(problem);
  process.exit(found.length > 0 ? 1 : 0);
}
