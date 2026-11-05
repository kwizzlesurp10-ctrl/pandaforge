import { build } from "esbuild";
import { cpSync, mkdirSync } from "node:fs";

mkdirSync("dist", { recursive: true });
cpSync("../packages/core/dist/inject.global.js", "dist/inject.global.js");
await build({
  entryPoints: ["src/server.ts", "src/mcp-stdio.ts", "src/smoke.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  outdir: "dist",
  packages: "external",
  // the workspace core package is TS source — bundle it in
  plugins: [{ name: "inline-core", setup(b) { b.onResolve({ filter: /^@pandaforge\/core/ }, (a) => ({ path: new URL(`../packages/core/src/${a.path.split("/")[2] ?? "index"}.ts`, import.meta.url).pathname })); } }],
  banner: { js: "#!/usr/bin/env node\nimport { createRequire as __cr } from 'module'; const require = __cr(import.meta.url);" },
  logLevel: "info",
});
console.log("🩸 bridge forged → bridge/dist");
