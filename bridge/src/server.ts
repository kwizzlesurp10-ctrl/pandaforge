import { createBridge } from "./app";
import { loadConfig } from "./config";
import { createDriver } from "./drivers";
import { BANNER, log } from "./log";
import { hasFfmpeg } from "./recorder";

async function main() {
  const cfg = loadConfig();
  console.error(BANNER);
  const driver = createDriver(cfg);
  await driver.start();
  const bridge = createBridge(cfg, driver);
  await bridge.listen();
  const base = `http://${cfg.host === "0.0.0.0" ? "localhost" : cfg.host}:${cfg.port}`;
  log.ok(`bridge up in ${cfg.mode.toUpperCase()} mode`);
  log.info(`  health     ${base}/health`);
  log.info(`  command    POST ${base}/api/command  {cmd,args}`);
  log.info(`  websocket  ${base.replace("http", "ws")}/ws   (agents)   ${base.replace("http", "ws")}/ext (extension)`);
  log.info(`  mcp        ${base}/mcp   (streamable HTTP)`);
  log.info(`  auth       ${cfg.token ? "token required" : "OFF (loopback only)"} · ffmpeg ${hasFfmpeg() ? "found" : "missing (MP4 disabled)"}`);
  const shutdown = async (sig: string) => {
    log.warn(`${sig} — laying the panda back in the grave`);
    await bridge.close().catch(() => {});
    await driver.close().catch(() => {});
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((e) => {
  log.error(e?.stack ?? e);
  process.exit(1);
});
