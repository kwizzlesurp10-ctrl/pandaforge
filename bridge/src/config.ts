import { randomBytes } from "node:crypto";
import { log } from "./log";

export type Mode = "launch" | "attach" | "extension";

const bool = (v: string | undefined, d: boolean) => (v === undefined || v === "" ? d : /^(1|true|yes|on)$/i.test(v));

export interface Config {
  mode: Mode;
  host: string;
  port: number;
  token: string;
  cdpUrl: string;
  headless: boolean;
  startUrl?: string;
  recordDir: string;
  viewport: { width: number; height: number };
  followNewTabs: boolean;
  chromiumArgs: string[];
  executablePath?: string;
}

export function loadConfig(env = process.env): Config {
  const mode = (env.PANDAFORGE_MODE ?? "launch") as Mode;
  if (!["launch", "attach", "extension"].includes(mode)) throw new Error(`PANDAFORGE_MODE must be launch|attach|extension, got ${mode}`);
  const host = env.PANDAFORGE_HOST ?? "127.0.0.1";
  let token = env.PANDAFORGE_TOKEN ?? "";
  const loopback = ["127.0.0.1", "localhost", "::1"].includes(host);
  if (!token && !loopback) {
    token = randomBytes(18).toString("base64url");
    log.warn(`PANDAFORGE_HOST=${host} is not loopback and no PANDAFORGE_TOKEN was set — generated one for this run:\n    PANDAFORGE_TOKEN=${token}`);
  }
  const [w, h] = (env.PANDAFORGE_VIEWPORT ?? "1366x900").split("x").map(Number);
  return {
    mode,
    host,
    // PANDAFORGE_PORT wins; otherwise the platform PORT (Render, HF, Fly, Railway…), then 8787
    port: Number(env.PANDAFORGE_PORT || env.PORT || 8787),
    token,
    cdpUrl: env.PANDAFORGE_CDP_URL ?? "http://127.0.0.1:9222",
    headless: bool(env.PANDAFORGE_HEADLESS, true),
    startUrl: env.PANDAFORGE_START_URL || undefined,
    recordDir: env.PANDAFORGE_RECORD_DIR ?? "./recordings",
    viewport: { width: w || 1366, height: h || 900 },
    followNewTabs: bool(env.PANDAFORGE_FOLLOW_TABS, true),
    chromiumArgs: (env.PANDAFORGE_CHROMIUM_ARGS ?? "").split(/\s+/).filter(Boolean),
    executablePath: env.PANDAFORGE_CHROME_PATH || undefined,
  };
}
