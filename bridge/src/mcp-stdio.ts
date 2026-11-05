/**
 * stdio MCP entry (Claude Desktop / Cursor / Claude Code).
 *  - PANDAFORGE_BRIDGE_URL set → proxy to that running bridge.
 *  - otherwise → boot an in-process driver + bridge (so the extension can still connect on /ext);
 *    if the port is already taken, fall back to proxying to it.
 */
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createBridge } from "./app";
import { loadConfig } from "./config";
import { createDriver } from "./drivers";
import { RemoteDriver } from "./drivers/remote";
import type { Driver } from "./drivers/types";
import { log } from "./log";
import { createMcpServer } from "./mcp/tools";
import { createSupabaseSinkFromEnv } from "./sink/supabase";
import { hostname } from "node:os";

async function main() {
  const cfg = loadConfig();
  let driver: Driver;
  let cleanup = async () => {};
  if (process.env.PANDAFORGE_BRIDGE_URL) {
    driver = new RemoteDriver(process.env.PANDAFORGE_BRIDGE_URL, cfg.token);
    await driver.start();
    log.info(`MCP stdio → remote bridge ${process.env.PANDAFORGE_BRIDGE_URL}`);
  } else {
    const local = createDriver(cfg);
    const bridge = createBridge(cfg, local);
    try {
      await bridge.listen();
      await local.start();
      // only the process that owns the port persists to Supabase
      const sink = await createSupabaseSinkFromEnv({ mode: cfg.mode, host: hostname(), agent: "pandaforge-mcp-stdio/0.1.0" });
      bridge.setSink(sink);
      driver = local;
      cleanup = async () => {
        await bridge.close().catch(() => {});
        await sink?.close().catch(() => {});
        await local.close().catch(() => {});
      };
      log.info(`MCP stdio with in-process ${cfg.mode} driver; bridge on :${cfg.port}`);
    } catch (e: any) {
      if (e?.code !== "EADDRINUSE") throw e;
      const url = `http://127.0.0.1:${cfg.port}`;
      log.warn(`port ${cfg.port} busy — proxying to the bridge already running at ${url}`);
      driver = new RemoteDriver(url, cfg.token);
      await driver.start();
    }
  }
  const server = createMcpServer(driver);
  await server.connect(new StdioServerTransport());
  const bye = async () => {
    await cleanup();
    process.exit(0);
  };
  process.stdin.on("close", bye);
  process.on("SIGINT", bye);
  process.on("SIGTERM", bye);
}

main().catch((e) => {
  log.error(e?.stack ?? e);
  process.exit(1);
});
