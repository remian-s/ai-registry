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

This is a **private** package, so every consumer needs read access to GitHub Packages.
The rule that never changes: **the committed `.npmrc` maps the scope to the registry and
nothing else — the token is always injected at runtime.**

### 1. Commit the scope mapping (token-free)

Add this line to your repository's `.npmrc` (a ready-to-copy file lives at
[`examples/consumer.npmrc`](examples/consumer.npmrc)):

```ini
@remian-s:registry=https://npm.pkg.github.com
```

Never add an `//npm.pkg.github.com/:_authToken=...` line to a committed file.

### 2. Authenticate — pick the row that matches you

| Consumer | How to authenticate |
| --- | --- |
| **Local developer** | `npm login --scope=@remian-s --registry=https://npm.pkg.github.com` (use your GitHub username and a Personal Access Token as the password), or add the `_authToken` line to your **user-level** `~/.npmrc` — never the repo `.npmrc`. |
| **Same-org GitHub Actions** | Provide a `GH_PKG_TOKEN` secret and inject it at build time (snippet below). Same-org workflows can often use the built-in `GITHUB_TOKEN` with `packages: read` instead. |
| **External / cross-org** | Provision a **classic Personal Access Token** with the `read:packages` scope, store it as a CI secret (e.g. `GH_PKG_TOKEN`), and inject it the same way. Each external consumer manages its own token. |

### 3. CI token injection helper

For any CI environment, write the token into `.npmrc` at build time from a secret — never
commit it:

```bash
[ -n "$GH_PKG_TOKEN" ] && echo "//npm.pkg.github.com/:_authToken=${GH_PKG_TOKEN}" >> .npmrc || true
```

Then `npm install @remian-s/ai-toolkit` resolves against GitHub Packages using the
injected token.

### Token hygiene (all consumers)

- The committed `.npmrc` contains the scope→registry mapping **only**.
- Tokens live in `~/.npmrc`, CI secrets, or the environment — never in the repository.
- A GitHub PAT for reading packages needs just the `read:packages` scope.
- Rotate and scope tokens minimally; never print them in CI logs.

## Publishing

This package publishes automatically to GitHub Packages when changes land on `main`.
Bump the `version` in `package.json` before merging — GitHub Packages rejects a
re-publish of an existing version.
