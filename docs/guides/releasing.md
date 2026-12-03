# Releasing a package

For whoever publishes a package of this workspace to npm.

## How publishing works

Pushing a tag named `<package folder>-v<version>` runs `.github/workflows/release.yml`. One job builds, tests and packs with no publish permission. A second job publishes that tarball with npm's trusted publishing, so no token is stored. A prerelease such as `0.1.0-alpha.0` goes to the `alpha` dist-tag; any other version goes to `latest`.

## Release

1. In a pull request, set `version` in the package's `package.json` and add a changelog entry. Merge it.
2. Rehearse: `gh workflow run release.yml -f tag=types-v0.3.0`. It publishes nothing.
3. Tag the merged commit on `main` and push the tag:

```sh
git fetch origin main
git tag types-v0.3.0 origin/main
git push origin types-v0.3.0
```

4. Check the result: `npm view @laudebugs/types dist-tags`.

## A new package

Publish a placeholder from your own machine, then add a trusted publisher in the package's settings on npmjs.com: organization `laudebugs`, repository `laudebugs`, workflow `release.yml`, environment `release`, with `npm publish` allowed. npm requires the first publish through a new publisher within 2 days. Add the folder's tag pattern to `release.yml`.

## Roll back

npm does not let a version number be reused. Publish a fixed version, and mark the bad one with `npm deprecate <package>@<version> "<reason>"`. To move `latest` back, use `npm dist-tag add <package>@<good version> latest`.
