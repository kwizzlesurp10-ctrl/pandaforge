#!/usr/bin/env node
/** Renders the popup + side panel of the built extension to PNGs (docs/preview-*.png). */
import { chromium } from "playwright";
import { mkdtempSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const ext = join(root, "extension/dist");
mkdirSync(join(root, "docs"), { recursive: true });
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "pf-ui-")), {
  channel: "chromium",
  headless: !process.env.HEADED,
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
});
let [sw] = ctx.serviceWorkers();
sw ??= await ctx.waitForEvent("serviceworker");
const id = new URL(sw.url()).host;
for (const [name, w, h] of [["popup", 400, 600], ["sidepanel", 460, 1000]]) {
  const p = await ctx.newPage();
  await p.setViewportSize({ width: w, height: h });
  await p.goto(`chrome-extension://${id}/${name}.html`);
  await p.waitForSelector(".hdr", { timeout: 8000 });
  await p.waitForTimeout(400);
  await p.screenshot({ path: join(root, `docs/preview-${name}.png`) });
  console.log(`📸 docs/preview-${name}.png`);
}
await ctx.close();
