#!/usr/bin/env node
// Turns a release tag, such as types-v0.3.0, into what to publish, and refuses a tag that does not match the code.
//   node scripts/release-plan.mjs <tag>     prints name=, version= and dist_tag= lines for GITHUB_OUTPUT
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const TAG = /^(?<dir>[a-z0-9]+(?:-[a-z0-9]+)*)-v(?<version>\d+\.\d+\.\d+(?:-(?<pre>[a-z]+)\.\d+)?)$/;

/** `readPackage(dir)` returns the parsed package.json of packages/<dir>, or undefined if there is none. */
export function releasePlan(tag, readPackage) {
  const match = TAG.exec(tag);
  if (!match) throw new Error(`"${tag}" is not <package folder>-v<version>, such as types-v0.3.0 or types-v1.0.0-alpha.0`);
  const { dir, version, pre } = match.groups;
  const pkg = readPackage(dir);
  if (!pkg) throw new Error(`there is no packages/${dir}`);
  if (pkg.private) throw new Error(`${pkg.name} is private`);
  if (pkg.version !== version) throw new Error(`${pkg.name} is at ${pkg.version} in package.json, but the tag says ${version}`);
  // A prerelease must never become what a plain install fetches.
  return { name: pkg.name, version, dist_tag: pre ?? 'latest' };
}

function readFromDisk(dir) {
  const file = join('packages', dir, 'package.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : undefined;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    for (const [key, value] of Object.entries(releasePlan(process.argv[2] ?? '', readFromDisk))) console.log(`${key}=${value}`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
