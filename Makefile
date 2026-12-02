# One task entry point. CI runs exactly these targets, so "green locally" means "green in CI".

.PHONY: help check check-docs check-code fmt test todos doctor ci

help: ## List targets
	@grep -E '^[a-z-]+:.*##' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  make %-12s %s\n", $$1, $$2}'

check: check-docs check-code ## Docs checks, lint, type-check and build

check-docs: ## Todo board, doc index, and fact-check log checks (no network, no build)
	node scripts/check-todos.mjs
	node scripts/check-doc-indexes.mjs
	node scripts/check-fact-log.mjs

check-code: ## Lint, type-check and build every package
	pnpm run lint
	pnpm run typecheck
	pnpm run build

fmt: ## Format and apply safe lint fixes
	pnpm run fmt

test: ## Repo script tests and package tests
	node --test scripts/test/*.test.mjs
	pnpm run test

todos: ## Print the todo board (derived, never committed)
	node scripts/check-todos.mjs --board

doctor: ## Check that required tools are installed
	@command -v git >/dev/null || (echo "missing: git" && exit 1)
	@command -v gh  >/dev/null || (echo "missing: gh (GitHub CLI)" && exit 1)
	@command -v node >/dev/null || (echo "missing: node (needed by scripts/)" && exit 1)
	@command -v pnpm >/dev/null || (echo "missing: pnpm (see packageManager in package.json)" && exit 1)
	@echo "ok"

ci: check test ## The whole fast lane locally
