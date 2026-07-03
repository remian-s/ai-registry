#!/usr/bin/env node
"use strict";

/**
 * @remian-s/ai-toolkit installer.
 *
 * Runs as `postinstall` and via `npx @remian-s/ai-toolkit install`. It copies the
 * bundled skill(s) into the consumer's `.claude/skills/` and inserts the team
 * conventions into the consumer's `CLAUDE.md` between managed sentinel markers,
 * recording everything in `.claude/.ai-toolkit-manifest.json`.
 *
 * Design contract:
 * - Idempotent: re-running updates the managed rules block in place and re-copies
 *   files rather than duplicating anything.
 * - Non-fatal: any failure is logged to stderr and the process still exits 0, so a
 *   broken postinstall never breaks the consumer's `npm install`.
 * - Always copies (never symlinks) so it is correct under both `npm install` (files in
 *   node_modules) and `npx` (files in a temporary cache that disappears afterwards).
 */

const fs = require("fs");
const path = require("path");

const pkg = require(path.join(__dirname, "package.json"));
const PACKAGE_NAME = pkg.name;
const PACKAGE_VERSION = pkg.version;

const MARKER_BEGIN = `<!-- BEGIN ${PACKAGE_NAME} -->`;
const MARKER_END = `<!-- END ${PACKAGE_NAME} -->`;

const MANIFEST_RELATIVE = path.join(".claude", ".ai-toolkit-manifest.json");

/**
 * Find the consumer project root: walk up from where npm/npx was invoked to the
 * nearest package.json that is not this package's own. Falls back to cwd.
 */
function findConsumerRoot() {
  const start = process.env.INIT_CWD || process.cwd();
  let dir = path.resolve(start);

  // If we somehow start inside our own install (node_modules/...), climb out of it.
  const packageRoot = path.resolve(__dirname);

  while (true) {
    const candidate = path.join(dir, "package.json");
    const isThisPackage = path.resolve(dir) === packageRoot;
    if (fs.existsSync(candidate) && !isThisPackage) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      // Reached filesystem root without a match — use the original start dir.
      return path.resolve(start);
    }
    dir = parent;
  }
}

/** Recursively copy a directory, returning the list of copied file paths (destinations). */
function copyDir(src, dest) {
  const copied = [];
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copied.push(...copyDir(srcPath, destPath));
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
      copied.push(destPath);
    }
  }
  return copied;
}

/** Insert or replace the managed rules block inside the consumer's CLAUDE.md. */
function upsertRulesBlock(consumerRoot, rulesBody) {
  const claudeMdPath = path.join(consumerRoot, "CLAUDE.md");
  const block = `${MARKER_BEGIN}\n${rulesBody.trim()}\n${MARKER_END}`;

  let existing = "";
  if (fs.existsSync(claudeMdPath)) {
    existing = fs.readFileSync(claudeMdPath, "utf8");
  }

  const beginIdx = existing.indexOf(MARKER_BEGIN);
  const endIdx = existing.indexOf(MARKER_END);

  let next;
  if (beginIdx !== -1 && endIdx !== -1 && endIdx > beginIdx) {
    // Replace the existing managed block in place (idempotent).
    const before = existing.slice(0, beginIdx);
    const after = existing.slice(endIdx + MARKER_END.length);
    next = `${before}${block}${after}`;
  } else {
    // Append a fresh managed block.
    const sep = existing.length === 0 || existing.endsWith("\n") ? "" : "\n";
    const lead = existing.length === 0 ? "" : "\n";
    next = `${existing}${sep}${lead}${block}\n`;
  }

  fs.writeFileSync(claudeMdPath, next, "utf8");
  return claudeMdPath;
}

function install() {
  const consumerRoot = findConsumerRoot();
  const skillsSrc = path.join(__dirname, "skills");
  const rulesSrc = path.join(__dirname, "rules", "CLAUDE.md");

  const installedFiles = [];

  // 1. Copy bundled skills into the consumer's .claude/skills/.
  if (fs.existsSync(skillsSrc)) {
    const skillsDest = path.join(consumerRoot, ".claude", "skills");
    const copied = copyDir(skillsSrc, skillsDest);
    for (const abs of copied) {
      installedFiles.push(path.relative(consumerRoot, abs).split(path.sep).join("/"));
    }
  }

  // 2. Insert the team conventions into the consumer's CLAUDE.md.
  let rulesInstalled = false;
  if (fs.existsSync(rulesSrc)) {
    const rulesBody = fs.readFileSync(rulesSrc, "utf8");
    upsertRulesBlock(consumerRoot, rulesBody);
    rulesInstalled = true;
  }

  // 3. Write the manifest so uninstall reads exact paths instead of guessing.
  const manifest = {
    package: PACKAGE_NAME,
    version: PACKAGE_VERSION,
    installedAt: new Date().toISOString(),
    installedFiles,
    rules: rulesInstalled ? { file: "CLAUDE.md", begin: MARKER_BEGIN, end: MARKER_END } : null,
  };
  const manifestPath = path.join(consumerRoot, MANIFEST_RELATIVE);
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");

  console.log(
    `${PACKAGE_NAME}@${PACKAGE_VERSION}: installed ${installedFiles.length} file(s)` +
      `${rulesInstalled ? " + conventions into CLAUDE.md" : ""} at ${consumerRoot}`
  );
}

// Non-fatal wrapper: never fail the consumer's npm install.
try {
  install();
} catch (err) {
  console.error(`${PACKAGE_NAME}: install step failed (continuing anyway): ${err && err.message}`);
  process.exitCode = 0;
}
