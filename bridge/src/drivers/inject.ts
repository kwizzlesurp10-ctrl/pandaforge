import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

let cached: string | undefined;
/** The bundled in-page agent (packages/core → dist/inject.global.js). */
export function injectSource(): string {
  if (cached) return cached;
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    process.env.PANDAFORGE_INJECT_PATH,
    resolve(here, "inject.global.js"), // bundled dist/
    resolve(here, "../../../packages/core/dist/inject.global.js"), // tsx from src/drivers
    resolve(here, "../../packages/core/dist/inject.global.js"),
  ].filter(Boolean) as string[];
  const hit = candidates.find((p) => existsSync(p));
  if (!hit) throw new Error(`inject.global.js not found — run \`npm run build -w @pandaforge/core\`. Looked in:\n${candidates.join("\n")}`);
  cached = readFileSync(hit, "utf8");
  return cached;
}
