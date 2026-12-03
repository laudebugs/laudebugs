#!/usr/bin/env node
// What a push to main has to do: version pending changesets, or publish the versions npm does not have yet.
//   node scripts/release-plan.mjs     prints needs_version=, publish= and packages= lines for GITHUB_OUTPUT
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const VERSION = /^\d+\.\d+\.\d+(?:-([a-z]+)\.\d+)?$/;

const isLower = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split('-')[0].split('.').map(Number));
  const i = x.findIndex((part, index) => part !== y[index]);
  return i !== -1 && x[i] < y[i];
};

/** The dist-tag a version goes to. `latest` is the version npm's latest tag names now, if any. */
export function distTag(name, version, latest) {
  const match = VERSION.exec(version);
  if (!match) throw new Error(`${name}: "${version}" is not a version this release publishes (1.2.3 or 1.2.3-alpha.0)`);
  const pre = match[1];
  // A prerelease must never become what a plain install fetches.
  if (pre === 'latest') throw new Error(`${name} ${version}: "latest" cannot be a prerelease name`);
  // npm moves latest wherever --tag says, even backwards.
  if (!pre && latest && !latest.includes('-') && isLower(version, latest)) {
    throw new Error(`${name} ${version} is lower than ${latest}, which latest names; publishing it would move latest back`);
  }
  return pre ?? 'latest';
}

/**
 * `packages` are `{ dir, pkg }`; `registry(name)` resolves to `{ versions, latest }` as npm has them.
 * While changesets are pending nothing publishes: the version pull request comes first.
 */
export async function releasePlan({ changesets, packages, registry }) {
  if (changesets.length > 0) return { needsVersion: true, packages: [] };
  const due = [];
  for (const { dir, pkg } of packages) {
    if (pkg.private) continue;
    const { versions, latest } = await registry(pkg.name);
    if (versions.includes(pkg.version)) continue;
    due.push({ dir, name: pkg.name, version: pkg.version, distTag: distTag(pkg.name, pkg.version, latest) });
  }
  return { needsVersion: false, packages: due };
}

export function pendingChangesets(root = '.') {
  const dir = join(root, '.changeset');
  if (!existsSync(dir)) return [];
  const pending = readdirSync(dir).filter((name) => name.endsWith('.md') && name !== 'README.md');
  // Leaving prerelease mode writes versions even with no new changeset.
  const pre = join(dir, 'pre.json');
  if (existsSync(pre) && JSON.parse(readFileSync(pre, 'utf8')).mode === 'exit') pending.push('pre.json');
  return pending;
}

export function workspacePackages(root = '.') {
  const base = join(root, 'packages');
  return readdirSync(base)
    .filter((dir) => existsSync(join(base, dir, 'package.json')))
    .map((dir) => ({ dir, pkg: JSON.parse(readFileSync(join(base, dir, 'package.json'), 'utf8')) }));
}

async function npm(name) {
  const response = await fetch(`https://registry.npmjs.org/${name.replace('/', '%2F')}`);
  if (response.status === 404) return { versions: [], latest: undefined };
  if (!response.ok) throw new Error(`${name}: the registry answered ${response.status}`);
  const body = await response.json();
  return { versions: Object.keys(body.versions ?? {}), latest: body['dist-tags']?.latest };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const plan = await releasePlan({ changesets: pendingChangesets(), packages: workspacePackages(), registry: npm });
    console.log(`needs_version=${plan.needsVersion}`);
    console.log(`publish=${plan.packages.length > 0}`);
    console.log(`packages=${JSON.stringify(plan.packages)}`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
