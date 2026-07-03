# Team Package Distribution via GitHub Packages — Implementation Plan

## Overview

Wrap the existing `code-review` skill into a private, scoped npm package —
`@remian-s/ai-toolkit` — published to GitHub Packages. Consumers install it with
`npm install`, and a `postinstall` step copies the skill into `.claude/skills/` and
appends the team conventions into their `CLAUDE.md`. Publishing is automated from
GitHub Actions on push to `main` using the built-in `GITHUB_TOKEN`. No AWS.

This is the GitHub Packages path (Model 1) from the m5l4 lesson, hand-built from
`m5l4-github-packages-spec-pack.md` and `m5l4-github-packages-spec-cicd.md`.

## Current State Analysis

- **The payload already exists and is publish-ready.** `skills/code-review/SKILL.md`
  has valid frontmatter (`name: code-review`, `description`, `metadata.version 1.0.0`,
  `category: quality`). This change is packaging plumbing, not authoring.
- **Greenfield packaging state.** No commits, no `package.json`, no `.npmrc`, no
  `.github/` workflow, no `install.js`/`uninstall.js`, no `rules/CLAUDE.md`.
- **The chosen path has no dedicated skill.** `pack-init`/`setup-cicd`/`tf-registry`
  target AWS CodeArtifact (`pack.yaml`, OIDC, `aws codeartifact login`, Terraform) and
  are deliberately NOT used here. Their installer/manifest concepts informed the specs
  but the code is written fresh from the GitHub Packages specs.
- **Team conventions exist as prose.** `context/conventions.md` holds the six-category
  team standards; it becomes the source for the shippable `rules/CLAUDE.md` payload.
- **Layout decision (locked in research):** single package at the **repo root**, not a
  `packages/` monorepo.

Grounding references: `context/changes/package-distribution/research.md`,
`.claude/prompts/m5l4-github-packages-spec-pack.md`,
`.claude/prompts/m5l4-github-packages-spec-cicd.md`.

## Desired End State

A consumer repo runs:

```bash
echo '@remian-s:registry=https://npm.pkg.github.com' >> .npmrc   # token-free
npm install @remian-s/ai-toolkit
```

and ends up with `.claude/skills/code-review/SKILL.md` installed, their `CLAUDE.md`
carrying the team conventions between sentinel markers, and a
`.claude/.ai-toolkit-manifest.json` recording what was installed. Running `npm install`
again is idempotent. `npx @remian-s/ai-toolkit uninstall` cleanly reverses it via the
manifest.

On the producer side, a push to `main` validates the package and publishes the new
version to GitHub Packages automatically. Verification:

- `npm pack --dry-run` at repo root lists only the intended files.
- The publish workflow succeeds and the version appears under the repo's Packages.
- A scratch consumer install produces the files above and is reversible.

### Key Discoveries:

- Skill payload ready: `skills/code-review/SKILL.md:1`
- Package/installer contract: `.claude/prompts/m5l4-github-packages-spec-pack.md:35`
- CI contract (perms, jobs): `.claude/prompts/m5l4-github-packages-spec-cicd.md:22`
- Conventions source for rules payload: `context/conventions.md:1`
- Committed `.npmrc` must be token-free (registry mapping only):
  `.claude/prompts/m5l4-github-packages-spec-pack.md:61`

## What We're NOT Doing

- **No AWS / CodeArtifact / Terraform / OIDC.** `pack.yaml`, `aws codeartifact login`,
  `id-token: write`, and the `pack-init`/`setup-cicd`/`tf-registry` skills are out of scope.
- **No monorepo.** Single package at repo root; a second package would be a later change.
- **No release-automation tooling** (changesets, semantic-release). Version bumps are
  manual for now.
- **No modification of the skill's behavior.** We package the existing SKILL.md as-is.
- **No publishing to public npmjs.com.**

## Implementation Approach

Build the package root-first: metadata and payloads (Phase 1), then the installer that
gives the package its runtime behavior (Phase 2), then the CI that publishes it
(Phase 3), then the consumer-facing auth/setup documentation for external and cross-org
installers (Phase 4). Each phase is independently verifiable — Phases 1–2 via `npm pack`
and a local scratch install, Phase 3 via a workflow dry-run/validation, Phase 4 via a
clean-room consumer walkthrough.

## Critical Implementation Details

- **Token hygiene is load-bearing, not cosmetic.** The committed root `.npmrc` must
  contain only `@remian-s:registry=https://npm.pkg.github.com` — never an `_authToken`.
  Every auth mechanism (local `npm login`, CI `GH_PKG_TOKEN`, external PAT) injects the
  token at runtime into a user/CI-level `.npmrc`, never the committed one.
- **`postinstall` must never fail the consumer's `npm install`.** Wrap installer work so
  any copy/append/link error is logged and swallowed (non-zero exit is forbidden). A
  broken postinstall must not break the consumer's whole dependency install.
- **Idempotency via sentinels + manifest.** Rules are written between
  `<!-- BEGIN @remian-s/ai-toolkit -->` / `<!-- END @remian-s/ai-toolkit -->`; re-install
  replaces the block in place rather than appending a duplicate. Uninstall reads
  `.claude/.ai-toolkit-manifest.json` rather than guessing paths.
- **npx copies, npm may link.** Under `npx <pkg> install` the package lives in a
  temporary cache, so files must be **copied** into the consumer; a plain `npm install`
  postinstall can resolve paths from `node_modules`. The installer must handle both.

## Phase 1: Package Skeleton, Metadata & Rules Payload

### Overview

Create the package's static surface at the repo root: manifest, published-file list,
token-free registry config, README skeleton, and the `rules/CLAUDE.md` payload distilled
from the team conventions. No runtime behavior yet.

### Changes Required:

#### 1. Package manifest

**File**: `package.json` (repo root, new)

**Intent**: Declare the scoped package so `npm publish` routes to GitHub Packages and
`npm install` triggers the installer; constrain the published tarball to only the
intended files.

**Contract**: `name: "@remian-s/ai-toolkit"`, `version: "0.1.0"`, `description`,
`license: "UNLICENSED"`, `engines.node: ">=20"`,
`publishConfig.registry: "https://npm.pkg.github.com"`,
`files: ["skills/", "rules/", "install.js", "uninstall.js", "README.md"]`,
`scripts.postinstall: "node install.js"`, `bin: { "ai-toolkit": "bin/cli.js" }`.
(The `bin` target is authored in Phase 2; declaring it here is fine as long as Phase 1
verification uses `npm pack --dry-run`, which does not execute it.)

#### 2. Token-free registry mapping

**File**: `.npmrc` (repo root, new)

**Intent**: Map the `@remian-s` scope to GitHub Packages for producer-side tooling
without embedding any credential.

**Contract**: Single line `@remian-s:registry=https://npm.pkg.github.com`. No
`_authToken`. This file is safe to commit.

#### 3. Shippable team-conventions rules payload

**File**: `rules/CLAUDE.md` (new)

**Intent**: Give consumers the team engineering conventions alongside the skill; this is
the content the installer appends into a consumer's `CLAUDE.md`.

**Contract**: Markdown distilled from `context/conventions.md` (the six categories:
Naming, Error handling, TypeScript, Functions, Security, Testing). Content only — the
sentinel markers are added by the installer at write time, not stored in this file.

#### 4. Package README skeleton

**File**: `README.md` (repo root, new)

**Intent**: Describe the package and what it installs; hold a placeholder "Consumer
setup" section that Phase 4 fills with the auth story.

**Contract**: Sections for What it installs, Quick start, and a `## Consumer setup`
placeholder. Keep it short; detailed auth lands in Phase 4.

### Success Criteria:

#### Automated Verification:

- `package.json` is valid JSON: `node -e "JSON.parse(require('fs').readFileSync('package.json','utf8'))"`
- `npm pack --dry-run` succeeds and lists only `skills/`, `rules/`, `install.js`, `uninstall.js`, `README.md`, `package.json`
- Committed `.npmrc` contains no token: `! grep -q "_authToken" .npmrc`
- `rules/CLAUDE.md` and `README.md` exist and are non-empty

#### Manual Verification:

- `rules/CLAUDE.md` faithfully reflects `context/conventions.md` (no dropped/altered rules)
- Package name/scope matches the intended GitHub owner (`@remian-s`)
- README reads clearly for a first-time consumer

**Implementation Note**: After automated verification passes, pause for human confirmation
of the manual items before starting Phase 2.

---

## Phase 2: Installer, Uninstaller & Manifest

### Overview

Give the package its runtime behavior: an idempotent installer that copies the skill and
appends rules into a consumer project, a manifest recording what was installed, a
manifest-driven uninstaller, and a `bin` CLI for manual `install`/`uninstall`.

### Changes Required:

#### 1. Installer

**File**: `install.js` (repo root, new)

**Intent**: On `postinstall` (and via the CLI), install the skill and rules into the
consumer project idempotently, recording results in a manifest, without ever failing the
consumer's `npm install`.

**Contract**: Locate the consumer project root (walk up from `INIT_CWD`/cwd to the
nearest `package.json` that is not this package). Copy `skills/code-review/` →
`<root>/.claude/skills/code-review/`. Ensure `<root>/CLAUDE.md` exists, then insert or
replace the block between `<!-- BEGIN @remian-s/ai-toolkit -->` and
`<!-- END @remian-s/ai-toolkit -->` with the contents of `rules/CLAUDE.md`. Write
`<root>/.claude/.ai-toolkit-manifest.json` = `{ package, version, installedFiles[], rulesMarker }`.
Detect npx-temp execution and copy (never symlink) in that case. Wrap the entire body so
any error is logged to stderr and the process still exits `0`.

#### 2. Uninstaller

**File**: `uninstall.js` (repo root, new)

**Intent**: Reverse an install using the manifest rather than guessing paths.

**Contract**: Read `.claude/.ai-toolkit-manifest.json`; remove the files it lists; strip
the sentinel-delimited block from `CLAUDE.md`; remove the manifest. No-op cleanly if the
manifest is absent.

#### 3. Manual CLI entry point

**File**: `bin/cli.js` (new; `bin` declared in Phase 1)

**Intent**: Allow `npx @remian-s/ai-toolkit install|uninstall` for consumers who prefer
explicit control over `postinstall`.

**Contract**: Node shebang; dispatch `install` → `install.js`, `uninstall` →
`uninstall.js`; print usage for anything else.

### Success Criteria:

#### Automated Verification:

- All three files parse: `node --check install.js && node --check uninstall.js && node --check bin/cli.js`
- Scratch install into a temp consumer creates `.claude/skills/code-review/SKILL.md`, the sentinel block in `CLAUDE.md`, and `.claude/.ai-toolkit-manifest.json`
- Running the installer twice produces no duplicate rules block (idempotency check)
- Uninstall removes the installed files, the sentinel block, and the manifest
- Simulated installer failure still exits `0` (postinstall non-fatal check)

#### Manual Verification:

- Sentinel block placement in a real `CLAUDE.md` reads correctly and doesn't clobber existing content
- npx-mode install (temp cache) copies files rather than leaving dangling links
- Manifest contents are accurate and sufficient to fully reverse the install

**Implementation Note**: After automated verification passes, pause for human confirmation
before starting Phase 3.

---

## Phase 3: Publish CI Workflow

### Overview

Automate validation and publishing to GitHub Packages: validate on PR and push, publish
on push to `main`, using the built-in `GITHUB_TOKEN` — no AWS, no long-lived secrets.

### Changes Required:

#### 1. Publish workflow

**File**: `.github/workflows/publish-ai-toolkit.yml` (new)

**Intent**: Validate the package on every PR/push and publish it on push to the default
branch.

**Contract**: `on: push` + `pull_request` for `[main, master]`. Top-level
`permissions: { contents: read, packages: write }` — no `id-token: write`, no `AWS_*`.
`validate` job: `actions/checkout@v4`, `actions/setup-node@v4` with
`registry-url: https://npm.pkg.github.com` and `scope: "@remian-s"`, then the checks
below, then `npm pack --dry-run`. `publish` job: `needs: validate`,
`if: github.event_name == 'push'`, same setup, `npm publish` with
`env.NODE_AUTH_TOKEN: ${{ secrets.GITHUB_TOKEN }}`.

Validation checks (reused from Phase 1/2 verification, centralized as a script or inline
steps): `package.json` has `name`/`version`/`publishConfig.registry`;
`skills/code-review/SKILL.md` exists with `name` + `description` frontmatter; frontmatter
`name` equals its directory name; `npm pack --dry-run` succeeds.

### Success Criteria:

#### Automated Verification:

- Workflow file exists and is valid YAML
- `grep -q "packages: write" .github/workflows/publish-ai-toolkit.yml`
- Workflow contains no AWS/OIDC residue: `! grep -qiE "id-token|aws|codeartifact" .github/workflows/publish-ai-toolkit.yml`
- Publish job is gated on push: workflow contains `if: github.event_name == 'push'`

#### Manual Verification:

- On a real push to `main`, the workflow runs, validation passes, and the version publishes to the repo's Packages
- A PR triggers validate-only (no publish)
- Re-pushing the same version fails at publish with a clear duplicate-version error (confirms version-bump discipline is needed)

**Implementation Note**: After automated verification passes, pause for human confirmation
of the live workflow run before starting Phase 4.

---

## Phase 4: Consumer Install & Auth Docs (External / Cross-Org)

### Overview

Document how any consumer — local dev, same-org CI, or external/cross-org — installs the
private package, with a token-free committed `.npmrc` and runtime token injection.

### Changes Required:

#### 1. Consumer setup section

**File**: `README.md` (fill the Phase 1 placeholder)

**Intent**: Give consumers a copy-paste setup that keeps tokens out of the repo across
all three audiences.

**Contract**: Document (a) committed consumer `.npmrc` = scope→registry mapping only;
(b) **local devs** authenticate via `npm login --scope=@remian-s --registry=https://npm.pkg.github.com`
or a user-level `~/.npmrc`; (c) **same-org CI** injects `GH_PKG_TOKEN` at build time;
(d) **external / cross-org consumers** provision a classic PAT with `read:packages` and
inject it the same way. Include the CI preinstall helper and an explicit "never commit
`_authToken`" warning.

**Contract (CI helper snippet)** — non-obvious because it must append at build time only:

```bash
[ -n "$GH_PKG_TOKEN" ] && echo "//npm.pkg.github.com/:_authToken=${GH_PKG_TOKEN}" >> .npmrc || true
```

#### 2. Consumer `.npmrc` example

**File**: `examples/consumer.npmrc` (new)

**Intent**: Ship a ready-to-copy, token-free consumer registry mapping so consumers don't
hand-roll it.

**Contract**: Single line `@remian-s:registry=https://npm.pkg.github.com`. A comment notes
it is token-free by design.

### Success Criteria:

#### Automated Verification:

- `examples/consumer.npmrc` exists and contains no `_authToken`: `! grep -q "_authToken" examples/consumer.npmrc`
- README `## Consumer setup` section is populated (placeholder text gone)
- README documents all three audiences: `grep -qi "read:packages" README.md`

#### Manual Verification:

- A clean-room external consumer (different org) can install using only the documented steps + a `read:packages` PAT
- No step instructs committing a token
- Local `npm login` path works for a human developer

**Implementation Note**: After automated verification passes, pause for human confirmation
of the clean-room consumer walkthrough.

---

## Testing Strategy

### Unit / Component Tests:

- Installer idempotency: two installs → one rules block, stable manifest
- Uninstall completeness: manifest-listed files and sentinel block fully removed
- Non-fatal postinstall: injected failure still exits `0`
- npx-temp detection: files copied, not linked

### Integration Tests:

- End-to-end producer→consumer: `npm pack` the tarball, install it into a scratch consumer
  repo, assert installed files + `CLAUDE.md` block + manifest, then uninstall and assert clean
- CI validate job rejects a package missing SKILL.md frontmatter (negative test)

### Manual Testing Steps:

1. Create a scratch consumer repo with a `.npmrc` scope mapping and a `read:packages` token
2. `npm install @remian-s/ai-toolkit`; verify `.claude/skills/code-review/SKILL.md`, the
   `CLAUDE.md` sentinel block, and the manifest
3. Re-run `npm install`; verify no duplication
4. `npx @remian-s/ai-toolkit uninstall`; verify clean reversal
5. Push a version bump to `main`; verify the workflow publishes it

## Migration Notes

Greenfield — no existing package or data to migrate. First publish is `0.1.0`. Because
publish is triggered on every push to `main`, each release requires a manual `version`
bump or `npm publish` will reject the duplicate version; document this in the README
release notes.

## References

- Related research: `context/changes/package-distribution/research.md`
- Package/installer spec: `.claude/prompts/m5l4-github-packages-spec-pack.md`
- CI/CD spec: `.claude/prompts/m5l4-github-packages-spec-cicd.md`
- Conventions source for rules payload: `context/conventions.md`
- Skill payload: `skills/code-review/SKILL.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Package Skeleton, Metadata & Rules Payload

#### Automated

- [x] 1.1 package.json is valid JSON — 04a4ad2
- [x] 1.2 npm pack --dry-run lists only the intended files — 04a4ad2
- [x] 1.3 Committed .npmrc contains no token — 04a4ad2
- [x] 1.4 rules/CLAUDE.md and README.md exist and are non-empty — 04a4ad2

#### Manual

- [x] 1.5 rules/CLAUDE.md faithfully reflects context/conventions.md — 04a4ad2
- [x] 1.6 Package name/scope matches the intended GitHub owner (@remian-s) — 04a4ad2
- [x] 1.7 README reads clearly for a first-time consumer — 04a4ad2

### Phase 2: Installer, Uninstaller & Manifest

#### Automated

- [x] 2.1 install.js, uninstall.js, bin/cli.js all pass node --check — 7cc9a65
- [x] 2.2 Scratch install creates skill, sentinel block, and manifest — 7cc9a65
- [x] 2.3 Running installer twice produces no duplicate rules block — 7cc9a65
- [x] 2.4 Uninstall removes installed files, sentinel block, and manifest — 7cc9a65
- [x] 2.5 Simulated installer failure still exits 0 (postinstall non-fatal) — 7cc9a65

#### Manual

- [x] 2.6 Sentinel block placement in a real CLAUDE.md reads correctly — 7cc9a65
- [x] 2.7 npx-mode install copies files rather than linking — 7cc9a65
- [x] 2.8 Manifest contents are accurate and sufficient to reverse the install — 7cc9a65

### Phase 3: Publish CI Workflow

#### Automated

- [x] 3.1 Workflow file exists and is valid YAML — accff35
- [x] 3.2 Workflow declares packages: write — accff35
- [x] 3.3 Workflow contains no AWS/OIDC residue — accff35
- [x] 3.4 Publish job is gated on push (if: github.event_name == 'push') — accff35

#### Manual

- [x] 3.5 Push to main runs the workflow, validation passes, version publishes — accff35 (run 28661569338)
- [ ] 3.6 A PR triggers validate-only (no publish)
- [ ] 3.7 Re-pushing the same version fails at publish with a clear duplicate error

### Phase 4: Consumer Install & Auth Docs (External / Cross-Org)

#### Automated

- [x] 4.1 examples/consumer.npmrc exists and contains no _authToken — b41b4f4
- [x] 4.2 README ## Consumer setup section is populated — b41b4f4
- [x] 4.3 README documents all three audiences (mentions read:packages) — b41b4f4

#### Manual

- [x] 4.4 Clean-room external consumer can install with only documented steps + a read:packages PAT — b41b4f4
- [x] 4.5 No step instructs committing a token — b41b4f4
- [x] 4.6 Local npm login path works for a human developer — b41b4f4
