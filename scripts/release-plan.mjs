#!/usr/bin/env node
// Turns a release tag, such as types-v0.3.0, into what to publish, and refuses a tag that does not match the code.
//   node scripts/release-plan.mjs <tag>     prints name=, version= and dist_tag= lines for GITHUB_OUTPUT
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const TAG = /^(?<dir>[a-z0-9]+(?:-[a-z0-9]+)*)-v(?<version>\d+\.\d+\.\d+(?:-(?<pre>[a-z]+)\.\d+)?)$/;

const isLower = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split('-')[0].split('.').map(Number));
  const i = x.findIndex((part, index) => part !== y[index]);
  return i !== -1 && x[i] < y[i];
};

/**
 * `readPackage(dir)` returns the parsed package.json of packages/<dir>, or undefined if there is none.
 * `latest` is the version npm's latest dist-tag names now, if the package is on npm.
 */
export function releasePlan(tag, readPackage, latest) {
  const match = TAG.exec(tag);
  if (!match) throw new Error(`"${tag}" is not <package folder>-v<version>, such as types-v0.3.0 or types-v1.0.0-alpha.0`);
  const { dir, version, pre } = match.groups;
  const pkg = readPackage(dir);
  if (!pkg) throw new Error(`there is no packages/${dir}`);
  if (pkg.private) throw new Error(`${pkg.name} is private`);
  if (pkg.version !== version) throw new Error(`${pkg.name} is at ${pkg.version} in package.json, but the tag says ${version}`);
  // A prerelease must never become what a plain install fetches, so it may not name its dist-tag "latest".
  if (pre === 'latest') throw new Error(`${version}: "latest" cannot be a prerelease name`);
  // npm moves latest wherever --tag says, even backwards.
  if (!pre && latest && !latest.includes('-') && isLower(version, latest)) {
    throw new Error(`${pkg.name} ${version} is lower than ${latest}, which latest names; publishing it would move latest back`);
  }
  return { name: pkg.name, version, dist_tag: pre ?? 'latest' };
}

function readFromDisk(dir) {
  const file = join('packages', dir, 'package.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : undefined;
}

async function npmLatest(name) {
  const response = await fetch(`https://registry.npmjs.org/-/package/${name.replace('/', '%2F')}/dist-tags`);
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`${name}: the registry answered ${response.status}`);
  return (await response.json()).latest;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const tag = process.argv[2] ?? '';
    const { name } = releasePlan(tag, readFromDisk);
    for (const [key, value] of Object.entries(releasePlan(tag, readFromDisk, await npmLatest(name)))) {
      console.log(`${key}=${value}`);
    }
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
