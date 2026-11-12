#!/usr/bin/env node
/**
 * Packages the unpacked MV3 Chrome extension into dedicated directories:
 *  - /home/keef/pandaforge/files/extension/
 *  - /home/keef/pandaforge/dist/extension/
 *
 * Ensures all 15 production runtime files and a standalone README.md are present.
 */

import { execSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const EXT_DIST = join(ROOT, "extension", "dist");
const TARGET_FILES_EXT = join(ROOT, "files", "extension");
const TARGET_DIST_EXT = join(ROOT, "dist", "extension");

console.log("🧩 Packaging PandaForge MV3 Extension for unpacked distribution...");

// 1. Build @pandaforge/core and extension if not present or if --build is specified
if (!existsSync(join(EXT_DIST, "manifest.json")) || process.argv.includes("--build")) {
  console.log("📦 Building @pandaforge/core and extension...");
  execSync("npm run build -w @pandaforge/core && npm run build -w extension", {
    cwd: ROOT,
    stdio: "inherit",
  });
}

// 2. Expected 15 runtime files
const REQUIRED_FILES = [
  "manifest.json",
  "background.js",
  "content.js",
  "pagehook.js",
  "popup.html",
  "popup.js",
  "sidepanel.html",
  "sidepanel.js",
  "offscreen.html",
  "offscreen.js",
  "ui.css",
  "icons/icon16.png",
  "icons/icon32.png",
  "icons/icon48.png",
  "icons/icon128.png",
];

// Check all required files exist in source
for (const file of REQUIRED_FILES) {
  const p = join(EXT_DIST, file);
  if (!existsSync(p)) {
    throw new Error(`Missing required extension file in dist: ${file}`);
  }
}

// Standalone README for unpacked folder
const EXTENSION_README = `# PandaForge Chrome Extension (Unpacked)

This directory contains the production-ready unpacked Chrome Manifest V3 extension for PandaForge.

## Quick Setup Instructions

1. Open your Chromium-based browser (Chrome, Brave, Edge).
2. Navigate to:
   - Chrome / Chromium: \`chrome://extensions\`
   - Brave: \`brave://extensions\`
   - Edge: \`edge://extensions\`
3. Toggle **Developer mode** ON (top-right corner).
4. Click **Load unpacked** (top-left).
5. Select this exact directory (\`files/extension\`).
6. Pin the **PandaForge** icon from the Extensions puzzle menu.
7. Open the Side Panel (Alt+Shift+P) and ensure the bridge server is running:
   \`\`\`bash
   scripts/start-dashboard.sh
   \`\`\`

For complete documentation, see [docs/EXTENSION_SETUP.md](../../docs/EXTENSION_SETUP.md).
`;

function populateDirectory(targetDir) {
  rmSync(targetDir, { recursive: true, force: true });
  mkdirSync(join(targetDir, "icons"), { recursive: true });

  for (const file of REQUIRED_FILES) {
    cpSync(join(EXT_DIST, file), join(targetDir, file));
  }

  writeFileSync(join(targetDir, "README.md"), EXTENSION_README, "utf8");
  console.log(`✓ Populated ${targetDir} (${REQUIRED_FILES.length} runtime files + README.md)`);
}

populateDirectory(TARGET_FILES_EXT);
populateDirectory(TARGET_DIST_EXT);

console.log("🎉 Extension packaging complete!");
