// esbuild-based MV3 bundler. Content/page scripts MUST be classic IIFEs (MV3
// content scripts can't be ES modules), the service worker is an ES module.
import { context, build } from "esbuild";
import { cpSync, mkdirSync, rmSync, existsSync } from "node:fs";

const watch = process.argv.includes("--watch");
const out = "dist";
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync("public", out, { recursive: true });

const common = { bundle: true, target: "chrome116", sourcemap: watch ? "inline" : false, minify: !watch, logLevel: "info", jsx: "automatic", define: { "process.env.NODE_ENV": watch ? '"development"' : '"production"' } };
const jobs = [
  { entryPoints: { background: "src/background/index.ts" }, format: "esm" },
  { entryPoints: { content: "src/content/index.ts" }, format: "iife" },
  { entryPoints: { pagehook: "src/content/pagehook.ts" }, format: "iife" },
  { entryPoints: { offscreen: "src/offscreen/offscreen.ts" }, format: "iife" },
  { entryPoints: { popup: "src/popup/main.tsx" }, format: "iife" },
  { entryPoints: { sidepanel: "src/sidepanel/main.tsx" }, format: "iife" },
].map((j) => ({ ...common, ...j, outdir: out }));

if (watch) {
  for (const j of jobs) await (await context(j)).watch();
  console.log("🐼 watching… reload the extension at chrome://extensions after changes");
} else {
  await Promise.all(jobs.map((j) => build(j)));
  if (!existsSync(`${out}/icons/icon128.png`)) console.warn("⚠ icons missing — run `npm run icons -w extension`");
  console.log("🩸 extension forged → extension/dist (Load unpacked)");
}
