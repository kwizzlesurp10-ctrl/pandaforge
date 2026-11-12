#!/usr/bin/env node
/**
 * Compiles the high-fidelity PandaForge Documentation PDF Manual:
 *   docs/pandaforge-manual.pdf (and copy at root pandaforge-manual.pdf)
 *
 * Uses Playwright Chromium with custom running headers and footers.
 */

import { existsSync, copyFileSync, unlinkSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const MANUAL_HTML = join(ROOT, "docs", "manual.html");
const PDF_OUT = join(ROOT, "docs", "pandaforge-manual.pdf");
const PDF_ROOT = join(ROOT, "pandaforge-manual.pdf");

console.log("📖 Generating PandaForge Official Documentation PDF Manual...");

if (!existsSync(MANUAL_HTML)) {
  throw new Error(`Manual HTML source not found: ${MANUAL_HTML}`);
}

const browser = await chromium.launch({
  headless: true,
  executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined,
});

const page = await browser.newPage();
const fileUrl = pathToFileURL(MANUAL_HTML).href;
console.log(`Loading manual HTML from ${fileUrl}...`);

await page.goto(fileUrl, { waitUntil: "networkidle" });

// Running header template (appears on page 2+ when top margin >= 20mm)
const headerTemplate = `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 7.5pt; width: 100%; padding: 0 15mm; display: flex; justify-content: space-between; align-items: center; color: #9f8bb8; border-bottom: 1px solid #310c4d; padding-bottom: 3px;">
  <span style="font-weight: 700; color: #ff2bd6; letter-spacing: 1px;">🐼 PANDAFORGE // OFFICIAL SYSTEM MANUAL</span>
  <span style="color: #00f0ff;">PROTOCOL V1.0 · ARCHITECTURE & API REFERENCE</span>
</div>`;

// Running footer template with dynamic page numbers
const footerTemplate = `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 7.5pt; width: 100%; padding: 0 15mm; display: flex; justify-content: space-between; align-items: center; color: #9f8bb8; border-top: 1px solid #310c4d; padding-top: 3px;">
  <span>CONFIDENTIAL & PROPRIETARY // FOR INTERNAL AGENT USE ONLY</span>
  <span>Page <span class="pageNumber" style="color: #00f0ff; font-weight: 700;"></span> of <span class="totalPages"></span></span>
</div>`;

console.log("Compiling PDF with Playwright Chromium print engine...");

await page.pdf({
  path: PDF_OUT,
  format: "A4",
  printBackground: true,
  displayHeaderFooter: true,
  headerTemplate,
  footerTemplate,
  margin: {
    top: "24mm",
    bottom: "24mm",
    left: "15mm",
    right: "15mm",
  },
});

await browser.close();

// Copy to root pandaforge-manual.pdf
try {
  if (existsSync(PDF_ROOT)) {
    unlinkSync(PDF_ROOT);
  }
  copyFileSync(PDF_OUT, PDF_ROOT);
  console.log(`✓ Copied PDF to root: ${PDF_ROOT}`);
} catch (e) {
  console.warn(`Note: Could not mirror to root: ${e.message}`);
}

console.log(`🎉 Documentation PDF Manual generated successfully: ${PDF_OUT}`);
