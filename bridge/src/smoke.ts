/** Smoke test: launch mode against a URL → snapshot + markdown + screenshot (+ click + HAR). */
import { writeFileSync, mkdirSync } from "node:fs";
import { loadConfig } from "./config";
import { PlaywrightDriver } from "./drivers/playwright";
import { log } from "./log";

const url = process.argv[2] ?? "https://example.com";
const out = process.env.SMOKE_OUT ?? "smoke-out";

async function main() {
  const cfg = { ...loadConfig(), mode: "launch" as const };
  const d = new PlaywrightDriver("launch", cfg);
  await d.start();
  try {
    mkdirSync(out, { recursive: true });
    log.info(`navigate ${url}`, await d.exec("navigate", { url }));
    const snap: any = await d.exec("snapshot", {});
    log.ok(`snapshot: ${snap.refCount} refs\n${snap.text}`);
    const md: any = await d.exec("markdown", { mode: "page" });
    log.ok(`markdown (${md.markdown.length} chars, ${md.chunks.length} chunks):\n${md.markdown}`);
    for (const kind of ["viewport", "fullPage", "annotated"] as const) {
      const shot: any = await d.exec("screenshot", { kind });
      writeFileSync(`${out}/${kind}.png`, Buffer.from(shot.base64, "base64"));
      log.ok(`screenshot ${kind}: ${out}/${kind}.png (${shot.base64.length} b64 chars)${shot.annotations ? `, ${shot.annotations.length} annotations` : ""}`);
    }
    const firstRef = /\[ref=(@e\d+)\]/.exec(snap.text)?.[1];
    if (firstRef) {
      const el: any = await d.exec("screenshot", { kind: "element", target: { ref: firstRef } });
      writeFileSync(`${out}/element.png`, Buffer.from(el.base64, "base64"));
      log.ok(`element screenshot of ${firstRef}`);
    }
    const har: any = await d.exec("har_export", {});
    writeFileSync(`${out}/session.har`, JSON.stringify(har, null, 2));
    log.ok(`HAR: ${har.log.entries.length} entries`);
    log.ok("SMOKE PASSED 🐼🩸");
  } finally {
    await d.close();
  }
}
main().catch((e) => {
  log.error("SMOKE FAILED", e?.stack ?? e);
  process.exit(1);
});
