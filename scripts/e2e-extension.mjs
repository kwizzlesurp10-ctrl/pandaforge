#!/usr/bin/env node
/**
 * End-to-end test of EXTENSION mode: boots the bridge (PANDAFORGE_MODE=extension), launches Playwright's
 * Chromium with extension/dist loaded, waits for the service worker to dial the bridge, then drives the
 * playground page through the bridge HTTP API.
 *   npm run build && node scripts/e2e-extension.mjs
 */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFileSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

const root = resolve(import.meta.dirname, "..");
const ext = join(root, "extension/dist");
const PORT = 8787; // the extension's default bridge URL is ws://localhost:8787/ext
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const site = createServer((_q, s) => s.writeHead(200, { "content-type": "text/html" }).end(readFileSync(join(root, "examples/fixtures/playground.html"))));
await new Promise((r) => site.listen(0, "127.0.0.1", r));
const pageUrl = `http://127.0.0.1:${site.address().port}/`;

const bridge = spawn(process.execPath, [join(root, "bridge/dist/server.js")], {
  env: { ...process.env, PANDAFORGE_MODE: "extension", PANDAFORGE_PORT: String(PORT), PANDAFORGE_TOKEN: "", PANDAFORGE_RECORD_DIR: join(tmpdir(), "pf-e2e-rec") },
  stdio: ["ignore", "inherit", "inherit"],
});

const call = async (cmd, args = {}) => {
  const r = await fetch(`http://127.0.0.1:${PORT}/api/command`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ cmd, args }) });
  const j = await r.json();
  if (!j.ok) throw new Error(`${cmd}: ${j.error}`);
  return j.result;
};

let ctx;
let failed = false;
try {
  ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "pf-profile-")), {
    channel: "chromium",
    headless: process.env.HEADED ? false : true,
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  });
  const page = ctx.pages()[0] ?? (await ctx.newPage());
  await page.goto(pageUrl);
  let connected = false;
  for (let i = 0; i < 40 && !connected; i++) {
    await sleep(500);
    connected = (await (await fetch(`http://127.0.0.1:${PORT}/health`)).json()).driver.connected;
  }
  if (!connected) throw new Error("extension never connected to the bridge");
  console.log("✔ extension connected to bridge");

  const snap = await call("snapshot", { interactiveOnly: true });
  console.log(`✔ snapshot via extension (${snap.refCount} refs)\n${snap.text}`);
  const user = /textbox "Username".*?\[ref=(@e\d+)\]/.exec(snap.text)[1];
  await call("type", { ref: user, text: "ext-panda", delayMs: 10 });
  await call("click", { role: "button", name: "Sign in" });
  const magic = /button "Summon".*?\[ref=(@e\d+)\]/.exec(snap.text)[1];
  await call("click", { text: "Re-render", exact: true });
  await call("click", { ref: magic });
  await call("drag", { from: { selector: "#card" }, to: { selector: "#drop" } });
  const after = await call("snapshot", {});
  for (const want of ["hello ext-panda", "Summoned!", "DROPPED"]) {
    if (!after.text.includes(want)) throw new Error(`expected "${want}" in snapshot after actions`);
    console.log(`✔ found "${want}"`);
  }
  const md = await call("markdown", { mode: "page" });
  if (!md.markdown.includes("| Mode | Transport |")) throw new Error("table not preserved in markdown");
  console.log(`✔ markdown (${md.chunks.length} chunks, table preserved)`);
  const logs = await call("console_logs", {});
  console.log(`✔ console (page-hook): ${logs.entries.map((e) => `${e.level}:${e.text}`).join(" | ")}`);
  const net = await call("network_log", {});
  console.log(`✔ network (page-hook): ${net.entries.length} entries`);
  const shot = await call("screenshot", { kind: "annotated" });
  writeFileSync(join(tmpdir(), "pf-ext-annotated.png"), Buffer.from(shot.base64, "base64"));
  console.log(`✔ annotated screenshot (${shot.annotations.length} boxes) → ${join(tmpdir(), "pf-ext-annotated.png")}`);
  const full = await call("screenshot", { kind: "fullPage" });
  console.log(`✔ full-page screenshot via chrome.debugger: ${full.width}x${full.height}`);
  const cdpLogs = await call("console_logs", {});
  console.log(`✔ CDP attached; console entries: ${cdpLogs.entries.length}`);
  await call("record_start", { mode: "screencast" });
  await call("scroll", { direction: "bottom", behavior: "smooth" });
  await call("scroll", { direction: "top", behavior: "smooth" });
  await sleep(500);
  const rec = await call("record_stop");
  console.log(`✔ screencast via extension → ${rec.path ?? rec.framesDir} (${rec.frames} frames)`);
  const har = await call("har_export");
  console.log(`✔ HAR entries: ${har.log.entries.length}`);
  const tabs = await call("tabs");
  console.log(`✔ tabs: ${tabs.length}`);
  console.log("\nE2E EXTENSION MODE PASSED 🐼🩸");
} catch (e) {
  failed = true;
  console.error("✖ E2E FAILED:", e.message);
} finally {
  await ctx?.close().catch(() => {});
  bridge.kill("SIGTERM");
  site.close();
  process.exit(failed ? 1 : 0);
}
