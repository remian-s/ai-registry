---
date: 2026-07-03T00:00:00Z
researcher: rsliwak
git_commit: uncommitted (repository has no commits yet)
branch: main
repository: ai-registry (github.com/remian-s/ai-registry)
topic: "Team package distribution via GitHub Packages and npm"
tags: [research, codebase, package-distribution, github-packages, npm, ai-toolkit, code-review]
status: complete
last_updated: 2026-07-03
last_updated_by: rsliwak
---

# Research: Team package distribution via GitHub Packages and npm

**Date**: 2026-07-03
**Researcher**: rsliwak
**Git Commit**: uncommitted (repository has no commits yet)
**Branch**: main
**Repository**: ai-registry (github.com/remian-s/ai-registry)

## Research Question

Build team package distribution using GitHub Packages and npm. The package lives at
the repo root; the first package `ai-toolkit` bundles the skill(s) from `skills/`.
The user noted that `pack-init` and `setup-cicd` skills are available.

**Decisions locked during scoping:**

- **Distribution model → GitHub Packages (Model 1).** The default/simpler path.
- **Layout → single package at the repo root** (not a `packages/` monorepo, despite
  the wording in `change.md`).

## Summary

This repo is a 10xDevs Module 5 / Lesson 4 exercise about distributing a team "AI
toolkit" as a private npm package. The lesson defines **two** delivery models, and the
repo currently carries assets for **both**, which is the single most important thing to
get straight before planning:

- **Model 1 — GitHub Packages** (the *default*, "Zadanie 2"): a private npm package on
  `https://npm.pkg.github.com`, published from GitHub Actions with the built-in
  `GITHUB_TOKEN`. No AWS. Defined by two prompt specs
  (`m5l4-github-packages-spec-pack.md`, `m5l4-github-packages-spec-cicd.md`).
- **Model 2 — AWS CodeArtifact** (the "AWS appendix"): a managed private npm registry
  provisioned with Terraform, published via OIDC role assumption. Defined by
  `m5l4-codeartifact-spec-*.md` and, crucially, by the **three installed skills**
  `pack-init`, `setup-cicd`, `tf-registry`.

**The mismatch that matters:** the user's intent (and the scoping decision) is **Model 1
/ GitHub Packages**, but `pack-init` and `setup-cicd` are written for **Model 2 /
CodeArtifact**. They emit `pack.yaml`, `aws codeartifact login`, `id-token: write` OIDC,
IAM/KMS Terraform — none of which the GitHub Packages path uses. **There is no dedicated
skill for the GitHub Packages path.** So the chosen path is driven by the two
`m5l4-github-packages-*` prompt specs and built largely by hand (or by adapting the
CodeArtifact skills, dropping their AWS-specific parts).

The content to distribute already exists and is validated-ready: `skills/code-review/SKILL.md`
(the artifact), backed by `context/spec-skill.md` and `context/conventions.md`.

Current state is **greenfield**: no commits, no `package.json`, no `packages/` dir, no
`.github/` workflow. Everything below is to-be-built.

## Detailed Findings

### The artifact to distribute already exists

- [`skills/code-review/SKILL.md`](skills/code-review/SKILL.md) — the finished skill:
  valid frontmatter (`name: code-review`, a `description`, `license: MIT`,
  `metadata.version "1.0.0"`, `category: quality`), six review categories, severity
  output format, decision rules. This is the payload the package ships.
- [`context/spec-skill.md`](context/spec-skill.md) — the skill's specification (triggers,
  inputs, process, severity levels, output). Source of truth for what the skill does.
- [`context/conventions.md`](context/conventions.md) — the team engineering conventions
  the skill reviews against (Naming, Error handling, TypeScript, Functions, Security,
  Testing; ≤5 rules each).
- [`.claude/prompts/m5l4-shared-conventions.md`](.claude/prompts/m5l4-shared-conventions.md)
  and [`.claude/prompts/m5l4-shared-spec-skill.md`](.claude/prompts/m5l4-shared-spec-skill.md)
  — the original handouts these were derived from. The distribution work does **not**
  need to regenerate the skill; it wraps the existing one.

### Model 1 — GitHub Packages (the chosen path)

Package requirements — [`.claude/prompts/m5l4-github-packages-spec-pack.md`](.claude/prompts/m5l4-github-packages-spec-pack.md):

- Package name `@twoj-zespol/ai-toolkit` (placeholder scope — must become the team's real
  GitHub org/user scope, e.g. `@remian-s`), short name `ai-toolkit`, version `0.1.0`,
  Node `>=20`.
- `publishConfig.registry: "https://npm.pkg.github.com"` — this is what routes `npm publish`
  to GitHub Packages.
- `files: ["skills/", "rules/", "install.js", "uninstall.js", "README.md"]` — only these
  ship in the tarball.
- `scripts.postinstall: "node install.js"`; optional `bin` exposing `ai-toolkit` for manual
  install/uninstall.
- Starter structure (spec, `pack.md:22`): `package.json`, `README.md`, `install.js`,
  `uninstall.js`, `skills/code-review/SKILL.md`, `rules/CLAUDE.md`.

Installer behavior (spec, `pack.md:71`):

- Locate consumer project root; install skills into `.claude/skills/<skill-name>/`;
  append rules into `CLAUDE.md` between sentinel markers
  `<!-- BEGIN @twoj-zespol/ai-toolkit -->` / `<!-- END ... -->`.
- Write `.claude/.ai-toolkit-manifest.json` (package version + installed files).
- **Idempotent**: re-running install updates managed blocks instead of duplicating; and
  postinstall must not fail the whole `npm install` if linking/cleanup fails.

Consumer & auth (spec, `pack.md:61` and `pack.md:87`):

- Committed consumer `.npmrc` contains **only** the scope→registry mapping
  (`@twoj-zespol:registry=https://npm.pkg.github.com`) — **never a token**.
- Optional CI `preinstall` helper appends `_authToken` from `$GH_PKG_TOKEN` at build time.
  Local devs use `npm login` or a user-level `.npmrc`.

CI/CD — [`.claude/prompts/m5l4-github-packages-spec-cicd.md`](.claude/prompts/m5l4-github-packages-spec-cicd.md):

- Workflow `.github/workflows/publish-ai-toolkit.yml`; triggers on push + PR to `main`/`master`.
- Permissions: `contents: read`, `packages: write` — **no** `id-token: write`, **no**
  `AWS_*`, **no** CodeArtifact login (spec explicitly forbids them, `cicd.md:29`).
- Validate job: `package.json` has `name`/`version`/`publishConfig.registry`;
  `skills/code-review/SKILL.md` exists; its frontmatter has `name`+`description`;
  frontmatter `name` matches the directory; `npm pack --dry-run` succeeds.
- Publish job (push only): `setup-node` with `registry-url` + `scope`, then `npm publish`
  with `NODE_AUTH_TOKEN: ${{ secrets.GITHUB_TOKEN }}`.

### Model 2 — AWS CodeArtifact (NOT chosen; where the installed skills point)

- [`.claude/skills/pack-init/SKILL.md`](.claude/skills/pack-init/SKILL.md) — scaffolds
  `packages/ai-toolkit/` with an **extra `pack.yaml`** and `bin/cli.js`, default scope
  `@10xdevs/ai-toolkit`. Explicitly "step two of the Model 2 pipeline… published to AWS
  CodeArtifact" (`pack-init:18`).
- [`.claude/skills/setup-cicd/SKILL.md`](.claude/skills/setup-cicd/SKILL.md) — emits
  `.github/workflows/ci.yml` with `id-token: write`, `aws-actions/configure-aws-credentials@v4`,
  `aws codeartifact login`, `AWS_ROLE_ARN` (`setup-cicd:43`). Pure CodeArtifact.
- [`.claude/skills/tf-registry/SKILL.md`](.claude/skills/tf-registry/SKILL.md) — Terraform
  for CodeArtifact domain/repos, KMS, IAM, OIDC role attach. Only for the "AWS appendix".
- Specs: [`m5l4-codeartifact-spec-cicd.md`](.claude/prompts/m5l4-codeartifact-spec-cicd.md),
  [`m5l4-codeartifact-spec-terraform.md`](.claude/prompts/m5l4-codeartifact-spec-terraform.md).

**Reusable parts** if you adapt these skills for Model 1: `pack-init`'s installer/manifest
logic and its SKILL.md-frontmatter validation are model-agnostic and match the GitHub
Packages spec. What to **drop**: `pack.yaml`, all `aws`/OIDC/Terraform pieces. What to
**change**: registry to `npm.pkg.github.com`, permissions to `packages: write`, scope to the
team's GitHub org.

### Side-by-side: the two models

| Aspect | Model 1 — GitHub Packages (chosen) | Model 2 — CodeArtifact (installed skills) |
| --- | --- | --- |
| Registry | `npm.pkg.github.com` | AWS CodeArtifact (`devs10x`/`npm`) |
| Publish auth | `GITHUB_TOKEN` (ephemeral, built-in) | OIDC role assume (`AWS_ROLE_ARN`) |
| Workflow perms | `contents: read`, `packages: write` | `contents: read`, `id-token: write` |
| Extra manifest | none | `pack.yaml` |
| Infra | none | Terraform (domain, repo, KMS, IAM) |
| Workflow file | `publish-ai-toolkit.yml` | `ci.yml` |
| Driven by | prompt specs only (**no skill**) | `pack-init`, `setup-cicd`, `tf-registry` |

### Layout decision: single package at repo root

- `change.md` says "package located in packages folder", but the scoping decision chose
  **single package at the repo root** (matches the GitHub Packages spec note: "repository
  root, unless the agent generated a monorepo layout", `cicd.md:13`).
- Consequence: `package.json` and installer live at the repo root; the published `files`
  list carries `skills/`, `rules/`, `install.js`, `uninstall.js`, `README.md`.
- Trade-off to record: adding a *second* package later (the `change.md` implies "first
  package") would require restructuring to a `packages/*` workspace. Fine for now given a
  single artifact, but flag it in the plan so the decision is deliberate.
- Note a gap: the spec's `files`/installer reference a `rules/CLAUDE.md`, which **does not
  exist yet** in the repo. Either create the rules payload (e.g. distilled from
  `context/conventions.md`) or drop `rules/` from `files` and the installer.

## Code References

- `skills/code-review/SKILL.md:1` - the artifact to package (valid frontmatter + process)
- `context/spec-skill.md:1` - skill specification (source of truth for behavior)
- `context/conventions.md:1` - team conventions the skill reviews against
- `context/changes/package-distribution/change.md:12` - user's stated intent (GitHub Packages)
- `.claude/prompts/m5l4-github-packages-spec-pack.md:35` - package.json + installer requirements (Model 1)
- `.claude/prompts/m5l4-github-packages-spec-cicd.md:22` - publish workflow requirements (Model 1)
- `.claude/skills/pack-init/SKILL.md:18` - CodeArtifact-oriented scaffold (Model 2)
- `.claude/skills/setup-cicd/SKILL.md:43` - CodeArtifact OIDC workflow (Model 2)
- `.claude/skills/tf-registry/SKILL.md:15` - CodeArtifact Terraform (Model 2)
- `.claude/prompts/m5l4-codeartifact-spec-cicd.md:1` - CodeArtifact CI spec (Model 2)
- `.claude/prompts/m5l4-codeartifact-spec-terraform.md:1` - CodeArtifact Terraform spec (Model 2)

## Architecture Insights

- **Wrap, don't regenerate.** The distributable content (`skills/code-review/SKILL.md`)
  already exists and is validated-ready. This change is packaging + publish plumbing, not
  authoring.
- **The validation gate is shared across both models** and is worth centralizing: `pack.yaml`
  aside, both CI specs enforce the same skill checks — SKILL.md frontmatter has `name` +
  `description`, `name` matches its directory, and `npm pack --dry-run` passes. The installer
  verification (`pack-init` "verify every SKILL.md starts with valid frontmatter") is the same
  invariant. Build one validation step and reuse it in CI and locally.
- **Token hygiene is a first-class requirement, not an afterthought.** Every spec repeats:
  committed `.npmrc` carries the registry mapping only; tokens come from env/secret at build
  time; never commit `_authToken`. The installer must also be defensive — `postinstall`
  failures must not break a consumer's `npm install`.
- **Idempotent, manifest-driven install/uninstall.** Install writes
  `.claude/.ai-toolkit-manifest.json`; uninstall reads the manifest rather than guessing
  paths; rules are managed between sentinel markers so re-install updates in place.
- **Placeholder scope must be resolved.** `@twoj-zespol` / `@10xdevs` are placeholders. The
  real GitHub scope (org or user `remian-s`) must be chosen before anything publishes, because
  the scope appears in `package.json`, `publishConfig`, `.npmrc`, sentinel markers, and CI
  `setup-node`.

## Historical Context (from prior changes)

- `context/changes/package-distribution/change.md` - the only prior artifact; status advanced
  `new → preparing` by this research. States the GitHub Packages + `packages/` intent that the
  scoping step refined to "single package at repo root".
- `context/archive/` - empty; no prior distribution work to draw on.

## Related Research

- None yet. This is the first research artifact under `context/changes/**/research.md`.

## Open Questions

1. **Real package scope.** What GitHub org/user scope replaces `@twoj-zespol`? (`@remian-s`?)
   Blocks `package.json`, `.npmrc`, sentinel markers, and CI config.
2. **`rules/` payload.** The spec ships `rules/CLAUDE.md`, which doesn't exist. Create it
   (from `context/conventions.md`?) or drop `rules/` from `files`/installer?
3. **Adapt the skills or hand-build?** Reuse `pack-init`/`setup-cicd` and strip their AWS
   parts, or write the GitHub Packages package + workflow from the prompt specs directly?
   (Recommendation: hand-build from the `m5l4-github-packages-*` specs — cleaner than fighting
   the skills' CodeArtifact assumptions — while cribbing `pack-init`'s installer/manifest logic.)
4. **Consumer auth for private install.** Same-org Actions may read via `GITHUB_TOKEN`; external
   consumers need a `GH_PKG_TOKEN`. Which consumers must this package support?
5. **Versioning/release policy.** Manual `version` bumps, or a release tool? Publish only on
   tags, or every push to `main`? (Spec publishes on every push to `main`/`master`.)
