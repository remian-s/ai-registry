# Team Package Distribution via GitHub Packages — Plan Brief

> Full plan: `context/changes/package-distribution/plan.md`
> Research: `context/changes/package-distribution/research.md`

## What & Why

Package the team's existing `code-review` skill into a private, scoped npm package
(`@remian-s/ai-toolkit`) published to GitHub Packages, so any consumer repo can pull the
skill and team conventions with a single `npm install`. This turns one-off generated
artifacts into versioned, distributable team tooling — no AWS, no manual copying.

## Starting Point

The skill payload already exists and is publish-ready (`skills/code-review/SKILL.md` with
valid frontmatter). Everything else is greenfield: no `package.json`, no installer, no CI
workflow, no `rules/CLAUDE.md`. The three installed skills (`pack-init`/`setup-cicd`/
`tf-registry`) target AWS CodeArtifact and are deliberately not used.

## Desired End State

A consumer adds a token-free `.npmrc` scope mapping, runs `npm install @remian-s/ai-toolkit`,
and gets `.claude/skills/code-review/SKILL.md` plus the team conventions inside their
`CLAUDE.md` (between sentinel markers), tracked by a manifest and cleanly reversible via
`npx @remian-s/ai-toolkit uninstall`. On push to `main`, GitHub Actions validates and
publishes the new version automatically.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) | Source |
| --- | --- | --- | --- |
| Distribution model | GitHub Packages (Model 1) | Simpler default, no AWS; matches the stated intent | Research |
| Package layout | Single package at repo root | Only one artifact today; monorepo is premature | Research |
| npm scope | `@remian-s/ai-toolkit` | GitHub Packages ties scope to the repo owner | Plan |
| Rules payload | Generate `rules/CLAUDE.md` from `conventions.md` | Consumers get conventions with the skill; matches spec | Plan |
| Build path | Hand-build from GitHub Packages specs | Clean output, no CodeArtifact residue | Plan |
| Release trigger | Publish on push to `main` | Matches the spec starter; simplest CI | Plan |
| Consumer audience | Local devs + same-org CI + external/cross-org | Broadest reach; drives the PAT auth story | Plan |

## Scope

**In scope:** `package.json`, token-free `.npmrc`, `rules/CLAUDE.md`, README, idempotent
installer + manifest-driven uninstaller, `bin` CLI, publish workflow, consumer auth docs
for all three audiences.

**Out of scope:** AWS/CodeArtifact/Terraform/OIDC, monorepo layout, release-automation
tooling, changes to the skill's behavior, publishing to public npmjs.

## Architecture / Approach

Root-first build: (1) static metadata + payloads, (2) the installer that gives the package
its runtime behavior, (3) CI that publishes it, (4) consumer-facing auth docs. The
installer copies the skill into `.claude/skills/`, manages a rules block between sentinel
markers in the consumer's `CLAUDE.md`, and records everything in
`.claude/.ai-toolkit-manifest.json`. Publishing uses the built-in `GITHUB_TOKEN`; consumers
inject their own read token at runtime so the committed `.npmrc` stays credential-free.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Skeleton, metadata & rules | package.json, .npmrc, README, rules/CLAUDE.md | Rules payload drifts from conventions.md |
| 2. Installer & manifest | idempotent install/uninstall, bin CLI | postinstall failing a consumer's npm install; npx-temp copy |
| 3. Publish CI | push-to-main GitHub Actions publish | duplicate-version publish without a bump |
| 4. Consumer auth docs | setup for local/CI/external consumers | a doc step that leaks a token into git |

**Prerequisites:** GitHub repo under `remian-s` with Packages enabled; a `read:packages`
PAT for testing external install; Node ≥20 locally.
**Estimated effort:** ~2–3 focused sessions across the four phases.

## Open Risks & Assumptions

- Assumes the package stays under `@remian-s`; moving to a team org later renames the scope
  and every consumer `.npmrc`.
- Push-to-main publishing needs manual `version` discipline or npm rejects duplicate versions.
- External/cross-org install depends on each consumer provisioning a PAT — outside this repo's control.
- `rules/CLAUDE.md` is a hand-distillation of `context/conventions.md`; must be kept in sync manually.

## Success Criteria (Summary)

- A scratch consumer installs the package and receives the skill + conventions block, then
  cleanly uninstalls via the manifest.
- A push to `main` publishes a new version to GitHub Packages with no AWS secrets involved.
- No committed file anywhere contains an npm auth token.
