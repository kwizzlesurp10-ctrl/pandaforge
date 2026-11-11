import { build } from "esbuild";
import { readFileSync } from "node:fs";

const core = new URL("../packages/core/", import.meta.url);
const inject = readFileSync(new URL("dist/inject.global.js", core), "utf8");

await build({
  entryPoints: ["src/handler.ts"],
  outfile: "lib/handler.mjs",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  packages: "external",
  alias: { playwright: "playwright-core" },
  plugins: [
    {
      name: "pandaforge",
      setup(b) {
        // workspace core package is TS source — bundle it in
        b.onResolve({ filter: /^@pandaforge\/core/ }, (a) => ({ path: new URL(`src/${a.path.split("/")[2] ?? "index"}.ts`, core).pathname }));
        // inline the in-page agent so the function needs no extra files
        b.onResolve({ filter: /drivers\/inject$|\.\/inject$/ }, (a) => (a.importer.includes("/bridge/src/drivers/") ? { path: "pf-inject", namespace: "pf" } : undefined));
        b.onLoad({ filter: /.*/, namespace: "pf" }, () => ({ contents: `const s = ${JSON.stringify(inject)}; export function injectSource() { return s; }`, loader: "js" }));
        // bridge sources import external packages; resolve them from this project
        b.onResolve({ filter: /^playwright$/ }, () => ({ path: "playwright-core", external: true }));
      },
    },
  ],
  banner: { js: "import { createRequire as __cr } from 'module'; const require = __cr(import.meta.url);" },
  logLevel: "info",
});
console.log("🩸 serverless bridge forged → bridge-vercel/lib/handler.mjs");
