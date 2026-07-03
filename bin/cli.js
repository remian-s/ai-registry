#!/usr/bin/env node
"use strict";

/**
 * ai-toolkit CLI — manual install/uninstall entry point.
 *
 *   npx @remian-s/ai-toolkit install
 *   npx @remian-s/ai-toolkit uninstall
 *
 * install.js and uninstall.js each perform their work on load, so we require only the
 * one the user asked for.
 */

const path = require("path");

const command = (process.argv[2] || "").toLowerCase();

switch (command) {
  case "install":
    require(path.join(__dirname, "..", "install.js"));
    break;
  case "uninstall":
    require(path.join(__dirname, "..", "uninstall.js"));
    break;
  default:
    console.log("Usage: ai-toolkit <install|uninstall>");
    process.exitCode = command ? 1 : 0;
}
