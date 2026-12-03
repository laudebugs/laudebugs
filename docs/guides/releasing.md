# Releasing a package

For whoever maintains the packages of this workspace.

## Day to day

1. With a change a user would notice, run `pnpm changeset`, pick the package and the bump, describe it, and commit the file.
2. Merge your pull request.
3. The release workflow opens or updates the "Version packages" pull request. It merges itself once `gate` passes.
4. That merge publishes every new version to npm with trusted publishing, and tags it `<folder>-v<version>`.

A prerelease version such as `0.1.0-alpha.0` goes to the `alpha` dist-tag; other versions go to `latest`.

To rehearse the plan and the pack without publishing: `gh workflow run release.yml`.

## Repository settings it needs

| Setting | Value |
|---|---|
| Actions secret `RELEASE_PR_TOKEN` | A fine-grained personal access token for this repository only, with **Contents** and **Pull requests** read and write |
| Branch protection on `main` | Require a pull request, and require the `gate` status check |
| General → Pull Requests | Allow auto-merge, allow squash merging |
| Environment `release` → deployment branches | Selected: the **branch** `main` |
| Environment `release` → required reviewers | None, so publishing does not wait |

## A new package

Publish a placeholder from your own machine, then add a trusted publisher in the package's settings on npmjs.com: organization `laudebugs`, repository `laudebugs`, workflow `release.yml`, environment `release`, with `npm publish` allowed. npm requires the first publish through a new publisher within 2 days.

## When a release fails

Re-run the failed jobs: versions already on npm are skipped. npm does not let a version number be reused, so for a bad release publish a fixed one and run `npm deprecate <package>@<version> "<reason>"`. To move `latest` back: `npm dist-tag add <package>@<good version> latest`.
