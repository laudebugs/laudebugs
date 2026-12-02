# Changelog

This file was generated using [@jscutlery/semver](https://github.com/jscutlery/semver).

## 0.3.0 (2026-12-02)

- The package has its code again: 0.2.1 on npm held only `package.json`.
- Files moved under `dist/`, and the build is CommonJS only. Importing the package by name works from `require` and from ES modules; imports of files inside 0.1.0 no longer resolve.
- `getEnumValues` is available from `latest` for the first time.
- Known problems: `DeepPartial` does not make keys optional, `filterKeys` declares the wrong return type, and `getEnumValues` also returns the names of a numeric enum.

## [0.2.5](https://github.com/laudebugs/laudebugs/compare/types-0.2.4...types-0.2.5) (2024-02-05)

### ⚙️ Chores

- update types ([31b6aa4](https://github.com/laudebugs/laudebugs/commit/31b6aa478f0bc763061b61f4d2e587dab062a63f))

## [0.2.4](https://github.com/laudebugs/laudebugs/compare/types-0.2.3...types-0.2.4) (2024-02-05)

### 🤖 Continuous Integration

- update publish script ([6865019](https://github.com/laudebugs/laudebugs/commit/686501943eccc27cfa56db55288e51648cf21838))

## [0.2.3](https://github.com/laudebugs/laudebugs/compare/types-0.2.2...types-0.2.3) (2024-02-05)

### ⚙️ Chores

- run nx repair ([839afa5](https://github.com/laudebugs/laudebugs/commit/839afa5132d6fcf61c123deeb0b095812690fc01))
- **types:** release version 0.2.3 ([32e0879](https://github.com/laudebugs/laudebugs/commit/32e0879d9f84b6e55fa130ff1bc23b3b07e5389e))

### 🤖 Continuous Integration

- **types:** update project.json ([a1a1696](https://github.com/laudebugs/laudebugs/commit/a1a16966d4f625c3201ccae6af27cafd8a311d58))
