# @remian-s/ai-toolkit

Team AI artifacts distributed as a private npm package through **GitHub Packages**.
Installing the package drops the team's Claude Code skills and engineering conventions
into a consumer repository.

## What it installs

- **`code-review` skill** → `.claude/skills/code-review/SKILL.md` — automated code review
  against the team engineering conventions.
- **Engineering conventions** → appended into the consumer's `CLAUDE.md` between managed
  sentinel markers.
- **Manifest** → `.claude/.ai-toolkit-manifest.json` records exactly what was installed so
  it can be cleanly removed.

## Quick start

```bash
# 1. Map the @remian-s scope to GitHub Packages (token-free; safe to commit)
echo '@remian-s:registry=https://npm.pkg.github.com' >> .npmrc

# 2. Authenticate (see "Consumer setup" below), then install
npm install @remian-s/ai-toolkit
```

Re-running `npm install` is idempotent. To remove everything the package installed:

```bash
npx @remian-s/ai-toolkit uninstall
```

## Consumer setup

<!-- Detailed authentication guidance (local devs, same-org CI, external/cross-org
consumers) is added in Phase 4 of the package-distribution change. -->

_Coming soon: how to authenticate to GitHub Packages without committing a token._

## Publishing

This package publishes automatically to GitHub Packages when changes land on `main`.
Bump the `version` in `package.json` before merging — GitHub Packages rejects a
re-publish of an existing version.
