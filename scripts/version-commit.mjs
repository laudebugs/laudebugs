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

/**
 * `git(...args)` returns the output bytes; `gh(args, input)` returns the trimmed text, and throws what gh printed
 * when a call fails.
 */
export function signedCommit({ base, head, branch, repo }, { git, gh, warn = console.warn }) {
  const text = (...args) => git(...args).toString().trim();
  const exists = (ref) => {
    try {
      gh(['api', `repos/${repo}/git/ref/heads/${ref}`]);
      return true;
    } catch (error) {
      // Only "not found" means absent; anything else, such as a refused token, must stop here with its own message.
      if (String(error.message).includes('HTTP 404')) return false;
      throw error;
    }
  };
  const point = (ref, sha) => {
    if (exists(ref)) gh(['api', '-X', 'PATCH', `repos/${repo}/git/refs/heads/${ref}`, '-f', `sha=${sha}`, '-F', 'force=true']);
    else gh(['api', `repos/${repo}/git/refs`, '-f', `ref=refs/heads/${ref}`, '-f', `sha=${sha}`]);
  };

  const baseSha = text('rev-parse', base);
  const changes = parseRawDiff(text('diff', '--raw', '--no-renames', base, head));
  const staging = `${branch}-staging`;
  point(staging, baseSha);
  try {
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
    return oid;
  } finally {
    // A leftover staging branch is harmless, since the next run moves it, so failing to delete it stops nothing.
    try {
      gh(['api', '-X', 'DELETE', `repos/${repo}/git/refs/heads/${staging}`]);
    } catch (error) {
      warn(`could not delete ${staging}: ${error.message}`);
    }
  }
}

function main([base, head, branch]) {
  const repo = process.env.REPO;
  if (!base || !head || !branch || !repo) throw new Error('usage: REPO=owner/name version-commit.mjs <base> <head> <branch>');
  const git = (...args) => execFileSync('git', args, { maxBuffer: 64 * 1024 * 1024 });
  const gh = (args, input) => {
    const run = spawnSync('gh', args, { input, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (run.status !== 0) throw new Error(`gh ${args.slice(0, 3).join(' ')}: ${(run.stderr || run.error?.message || '').trim()}`);
    return run.stdout.trim();
  };
  const oid = signedCommit({ base, head, branch, repo }, { git, gh });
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
