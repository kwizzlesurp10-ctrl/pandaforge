// Bundles the in-page agent into a single IIFE (window.__pandaforge) that
// the Playwright drivers inject via addInitScript/evaluate.
import { build } from "esbuild";
await build({
  entryPoints: ["src/inject.ts"],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "chrome110",
  outfile: "dist/inject.global.js",
  minify: true,
  legalComments: "none",
});
console.log("🐼 core: dist/inject.global.js forged");
