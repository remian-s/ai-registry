#!/usr/bin/env node
"use strict";

/**
 * @remian-s/ai-toolkit uninstaller.
 *
 * Reverses an install using `.claude/.ai-toolkit-manifest.json` rather than guessing
 * paths: removes the files the manifest lists, strips the managed rules block from
 * CLAUDE.md, and deletes the manifest. No-ops cleanly when no manifest is present.
 */

const fs = require("fs");
const path = require("path");

const MANIFEST_RELATIVE = path.join(".claude", ".ai-toolkit-manifest.json");

/** Walk up from the invocation dir to the nearest dir containing the manifest. */
function findManifestRoot() {
  const start = path.resolve(process.env.INIT_CWD || process.cwd());
  let dir = start;
  while (true) {
    if (fs.existsSync(path.join(dir, MANIFEST_RELATIVE))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

/** Remove a file, then prune now-empty parent directories up to (not including) root. */
function removeFileAndEmptyParents(root, relFile) {
  const abs = path.join(root, relFile);
  if (fs.existsSync(abs)) {
    fs.rmSync(abs, { force: true });
  }
  let dir = path.dirname(abs);
  const stopAt = path.resolve(root);
  while (path.resolve(dir) !== stopAt) {
    try {
      if (fs.readdirSync(dir).length === 0) {
        fs.rmdirSync(dir);
        dir = path.dirname(dir);
      } else {
        break;
      }
    } catch {
      break;
    }
  }
}

/** Strip the managed sentinel block (inclusive) from the consumer's CLAUDE.md. */
function stripRulesBlock(root, rules) {
  const claudeMdPath = path.join(root, rules.file || "CLAUDE.md");
  if (!fs.existsSync(claudeMdPath)) return;

  const content = fs.readFileSync(claudeMdPath, "utf8");
  const beginIdx = content.indexOf(rules.begin);
  const endIdx = content.indexOf(rules.end);
  if (beginIdx === -1 || endIdx === -1 || endIdx < beginIdx) return;

  const before = content.slice(0, beginIdx).replace(/\n+$/, "");
  const after = content.slice(endIdx + rules.end.length).replace(/^\n+/, "");
  const joined = before && after ? `${before}\n\n${after}` : `${before}${after}`;
  const next = joined.length ? joined.replace(/\n*$/, "\n") : "";
  fs.writeFileSync(claudeMdPath, next, "utf8");
}

function uninstall() {
  const root = findManifestRoot();
  if (!root) {
    console.log("@remian-s/ai-toolkit: nothing to uninstall (no manifest found).");
    return;
  }

  const manifestPath = path.join(root, MANIFEST_RELATIVE);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

  for (const relFile of manifest.installedFiles || []) {
    removeFileAndEmptyParents(root, relFile);
  }

  if (manifest.rules) {
    stripRulesBlock(root, manifest.rules);
  }

  fs.rmSync(manifestPath, { force: true });
  // Prune .claude if it is now empty.
  removeFileAndEmptyParents(root, path.join(".claude", ".__prune__"));

  console.log(
    `${manifest.package || "@remian-s/ai-toolkit"}: removed ${
      (manifest.installedFiles || []).length
    } file(s)${manifest.rules ? " + conventions block from CLAUDE.md" : ""} at ${root}`
  );
}

try {
  uninstall();
} catch (err) {
  console.error(`@remian-s/ai-toolkit: uninstall failed: ${err && err.message}`);
  process.exitCode = 1;
}
