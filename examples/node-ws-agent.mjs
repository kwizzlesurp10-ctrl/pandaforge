#!/usr/bin/env node
/**
 * Drive PandaForge over its WebSocket API (any mode).
 *   PANDAFORGE_URL=ws://localhost:8787/ws PANDAFORGE_TOKEN=... node examples/node-ws-agent.mjs https://example.com
 * Needs `ws` (installed in the monorepo) — or Node 22+ global WebSocket.
 */
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { writeFileSync } from "node:fs";

const WS = globalThis.WebSocket ?? (await import("ws")).default;
const base = process.env.PANDAFORGE_URL ?? "ws://localhost:8787/ws";
const token = process.env.PANDAFORGE_TOKEN;
const target = process.argv[2] ?? pathToFileURL(resolve(import.meta.dirname, "fixtures/playground.html")).href;

const url = new URL(base);
if (token) url.searchParams.set("token", token);
const ws = new WS(url);
const pending = new Map();
let seq = 0;

const call = (cmd, args = {}) =>
  new Promise((res, rej) => {
    const id = `n${++seq}`;
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ kind: "request", id, cmd, args }));
  });

ws.onmessage = (ev) => {
  const msg = JSON.parse(String(ev.data));
  if (msg.kind === "response") {
    const p = pending.get(msg.id);
    pending.delete(msg.id);
    msg.ok ? p?.res(msg.result) : p?.rej(new Error(msg.error));
  } else if (msg.kind === "event" && msg.topic === "console") {
    console.log("  [console]", msg.data.level, msg.data.text);
  }
};

ws.onopen = async () => {
  try {
    ws.send(JSON.stringify({ kind: "subscribe", topics: ["console", "log"] }));
    console.log("navigate →", await call("navigate", { url: target }));
    const snap = await call("snapshot", { interactiveOnly: true });
    console.log(`\n🐼 interactive snapshot (${snap.refCount} refs)\n${snap.text}\n`);

    if (snap.text.includes("Username")) {
      // playground flow: type, check, submit, self-healing ref, drag, scroll
      const userRef = /textbox "Username".*?\[ref=(@e\d+)\]/.exec(snap.text)?.[1];
      await call("type", { ref: userRef, text: "necromancer", delayMs: 25 });
      await call("click", { role: "checkbox", name: "Remember" });
      await call("click", { role: "button", name: "Sign in" });
      const magicRef = /button "Summon".*?\[ref=(@e\d+)\]/.exec(snap.text)?.[1];
      await call("click", { text: "Re-render", exact: true }); // replaces #magic with a fresh node → ref goes stale
      console.log("healed click →", await call("click", { ref: magicRef }));
      console.log("drag →", await call("drag", { from: { selector: "#card" }, to: { selector: "#drop" } }));
      console.log("scroll →", await call("scroll", { direction: "bottom", behavior: "smooth" }));
      const after = await call("snapshot", {});
      console.log("\nafter:\n" + after.text.split("\n").filter((l) => /hello|Summoned|DROPPED/.test(l)).join("\n"));
    }

    const md = await call("markdown", { mode: "page" });
    console.log(`\n📝 markdown (${md.chunks.length} chunks)\n${md.markdown.slice(0, 1200)}\n`);
    const shot = await call("screenshot", { kind: "annotated" });
    writeFileSync("pandaforge-annotated.png", Buffer.from(shot.base64, "base64"));
    console.log(`📸 annotated screenshot → pandaforge-annotated.png (${shot.annotations?.length ?? 0} boxes)`);
    const logs = await call("console_logs", { limit: 20 });
    console.log("🧾 console:", logs.entries.map((e) => `${e.level}: ${e.text}`));
    const har = await call("har_export", {});
    console.log(`🌐 HAR entries: ${har.log.entries.length}`);
  } catch (e) {
    console.error("✖", e.message);
    process.exitCode = 1;
  } finally {
    ws.close();
  }
};
ws.onerror = (e) => {
  console.error("WebSocket error — is the bridge running? (npm run dev:bridge)", e.message ?? "");
  process.exit(1);
};
