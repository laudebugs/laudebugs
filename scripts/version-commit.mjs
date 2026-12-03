#!/usr/bin/env node
// Makes a checked version commit again through GitHub's API, so that GitHub signs it, and points the release branch
// at it. A commit pushed with git is unsigned, and a branch that requires signed commits will not merge it.
//   node scripts/version-commit.mjs <base> <head> <branch>     REPO and GH_TOKEN in the environment
//
// The commit is first made on a staging branch that starts at the base: moving the pull request's branch back to the
// base, even for a moment, could close the pull request. Only node: modules and version-check.mjs are imported, since
// this runs in the one step that holds the token.
import { execFileSync, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { parseRawDiff } from './version-check.mjs';

const MUTATION = 'mutation($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { oid } } }';

/** What createCommitOnBranch needs for the changes; `read(path)` returns the new contents of a file as bytes. */
export function fileChanges(changes, read) {
  return {
    additions: changes
      .filter((change) => change.status !== 'D')
      .map(({ path }) => ({ path, contents: read(path).toString('base64') })),
    deletions: changes.filter((change) => change.status === 'D').map(({ path }) => ({ path })),
  };
}

function main([base, head, branch]) {
  const repo = process.env.REPO;
  if (!base || !head || !branch || !repo) throw new Error('usage: REPO=owner/name version-commit.mjs <base> <head> <branch>');
  const git = (...args) => execFileSync('git', args, { maxBuffer: 64 * 1024 * 1024 });
  const text = (...args) => git(...args).toString().trim();
  const gh = (args, input) => execFileSync('gh', args, { input, encoding: 'utf8' }).trim();
  const exists = (ref) => spawnSync('gh', ['api', `repos/${repo}/git/ref/heads/${ref}`], { stdio: 'ignore' }).status === 0;
  const point = (ref, sha) => {
    if (exists(ref)) gh(['api', '-X', 'PATCH', `repos/${repo}/git/refs/heads/${ref}`, '-f', `sha=${sha}`, '-F', 'force=true']);
    else gh(['api', `repos/${repo}/git/refs`, '-f', `ref=refs/heads/${ref}`, '-f', `sha=${sha}`]);
  };

  const baseSha = text('rev-parse', base);
  const changes = parseRawDiff(text('diff', '--raw', '--no-renames', base, head));
  const staging = `${branch}-staging`;
  point(staging, baseSha);
  const input = {
    branch: { repositoryNameWithOwner: repo, branchName: staging },
    expectedHeadOid: baseSha,
    message: { headline: text('log', '-1', '--format=%s', head) },
    fileChanges: fileChanges(changes, (path) => git('show', `${head}:${path}`)),
  };
  const answer = JSON.parse(gh(['api', 'graphql', '--input', '-'], JSON.stringify({ query: MUTATION, variables: { input } })));
  const oid = answer.data?.createCommitOnBranch?.commit?.oid;
  if (!oid) throw new Error(`GitHub made no commit: ${JSON.stringify(answer.errors ?? answer)}`);
  const verified = gh(['api', `repos/${repo}/commits/${oid}`, '--jq', '.commit.verification.verified']);
  if (verified !== 'true') throw new Error(`commit ${oid} is not signed`);
  point(branch, oid);
  gh(['api', '-X', 'DELETE', `repos/${repo}/git/refs/heads/${staging}`]);
  console.log(`${branch} is at the signed commit ${oid}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
