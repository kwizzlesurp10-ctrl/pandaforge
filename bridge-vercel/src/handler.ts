/**
 * PandaForge serverless bridge (Vercel Functions, Fluid compute).
 *
 * Every request launches a fresh headless Chromium (@sparticuz/chromium + playwright-core),
 * runs the command(s) through the SAME PlaywrightDriver + MCP tool definitions as the Docker bridge,
 * then closes the browser. Multi-step flows use `batch` (one browser, many steps).
 */
import { COMMANDS, PROTOCOL_VERSION, type CommandName } from "@pandaforge/core/protocol";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import { bus, type BusEvent } from "../../bridge/src/bus";
import type { Config } from "../../bridge/src/config";
import { PlaywrightDriver } from "../../bridge/src/drivers/playwright";
import type { Driver } from "../../bridge/src/drivers/types";
import { createMcpServer } from "../../bridge/src/mcp/tools";

const VERSION = "0.2.0";
const MAX_DURATION = Number(process.env.PANDAFORGE_MAX_DURATION_SEC || 300);
/** Vercel caps a function response at 4.5 MB; keep payloads well under it. */
const MAX_RESPONSE = 4_200_000;
const MAX_STEPS = 50;
const RECORD_DIR = "/tmp/pandaforge-recordings";

type Step = { cmd: string; args?: unknown };

// ---------------------------------------------------------------- auth / http helpers
const token = () => process.env.PANDAFORGE_TOKEN ?? "";
function tokenOk(req: IncomingMessage): boolean {
  const t = token();
  if (!t) return false; // never run an open browser on the public internet
  const url = new URL(req.url ?? "/", "http://x");
  const got = req.headers.authorization?.replace(/^Bearer\s+/i, "") ?? (req.headers["x-pandaforge-token"] as string | undefined) ?? url.searchParams.get("token") ?? "";
  const a = Buffer.from(got);
  const b = Buffer.from(t);
  return a.length === b.length && timingSafeEqual(a, b);
}
function send(res: ServerResponse, status: number, body: unknown) {
  if (res.headersSent) return;
  let raw = JSON.stringify(body);
  if (raw.length > MAX_RESPONSE) {
    status = 413;
    raw = JSON.stringify({ ok: false, error: `response is ${(raw.length / 1e6).toFixed(1)} MB; Vercel caps responses at 4.5 MB. Use screenshot format "jpeg" with a lower quality, kind "viewport", or fewer steps.` });
  }
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(raw);
}
function cors(res: ServerResponse) {
  res.setHeader("access-control-allow-origin", process.env.PANDAFORGE_CORS_ORIGIN ?? "*");
  res.setHeader("access-control-allow-headers", "authorization, content-type, mcp-session-id, mcp-protocol-version, last-event-id, x-pandaforge-token");
  res.setHeader("access-control-allow-methods", "GET, POST, DELETE, OPTIONS");
  res.setHeader("access-control-expose-headers", "mcp-session-id");
}
async function readBody(req: IncomingMessage & { body?: unknown }): Promise<any> {
  // Vercel's Node runtime pre-parses JSON into req.body; fall back to the raw stream elsewhere.
  if (req.body !== undefined) return typeof req.body === "string" ? JSON.parse(req.body || "null") : req.body;
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : undefined;
}

// ---------------------------------------------------------------- browser per request
async function launchConfig(): Promise<Config> {
  const local = process.env.PANDAFORGE_CHROME_PATH; // local dev: point at any Chromium
  let executablePath = local;
  let args: string[] = [];
  if (!local) {
    const chromium = (await import("@sparticuz/chromium")).default;
    chromium.setGraphicsMode = false;
    executablePath = await chromium.executablePath();
    args = chromium.args;
  }
  try {
    const ff = (await import("ffmpeg-static")).default as unknown as string | null;
    if (ff && existsSync(ff) && !process.env.FFMPEG_PATH) process.env.FFMPEG_PATH = ff;
  } catch {
    /* optional */
  }
  const [w, h] = (process.env.PANDAFORGE_VIEWPORT ?? "1366x900").split("x").map(Number);
  return {
    mode: "launch",
    host: "0.0.0.0",
    port: 0,
    token: token(),
    cdpUrl: "",
    headless: true,
    recordDir: RECORD_DIR,
    viewport: { width: w || 1366, height: h || 900 },
    followNewTabs: true,
    chromiumArgs: args,
    executablePath,
  };
}

/** Lazily launches Chromium on the first command; collects bus events for this request. */
class RequestDriver implements Driver {
  readonly mode = "launch" as const;
  private inner?: PlaywrightDriver;
  private starting?: Promise<PlaywrightDriver>;
  readonly events: BusEvent[] = [];
  private onEv = (e: BusEvent) => {
    if (e.topic !== "frame" && e.topic !== "record-chunk" && this.events.length < 300) this.events.push(e);
  };
  constructor() {
    bus.on("event", this.onEv);
  }
  private async get() {
    if (this.inner) return this.inner;
    this.starting ??= (async () => {
      const d = new PlaywrightDriver("launch", await launchConfig());
      await d.start();
      this.inner = d;
      return d;
    })();
    return this.starting;
  }
  async start() {
    await this.get();
  }
  async exec<C extends CommandName>(cmd: C, args: any): Promise<unknown> {
    const d = await this.get();
    const t0 = Date.now();
    try {
      const out = await d.exec(cmd, args ?? {});
      bus.publish("log", { level: "ok", msg: `✔ ${cmd} (${Date.now() - t0}ms)` });
      return cmd === "record_stop" ? inlineRecording(out) : out;
    } catch (e: any) {
      bus.publish("log", { level: "error", msg: `✖ ${cmd}: ${e?.message ?? e}` });
      throw e;
    }
  }
  pageUrl() {
    return this.inner?.page?.url();
  }
  /** After a click / submit, give a triggered navigation a moment to land before the next batch step. */
  async settle(ms = 400) {
    const page = this.inner?.page;
    if (!page) return;
    await page.waitForTimeout(ms);
    await page.waitForLoadState("load", { timeout: 8000 }).catch(() => {});
  }
  info() {
    return { ...(this.inner?.info() ?? { connected: false }), mode: "serverless" };
  }
  async close() {
    bus.off("event", this.onEv);
    const d = this.inner ?? (this.starting ? await this.starting.catch(() => undefined) : undefined);
    await d?.close().catch(() => {});
  }
}

/** /tmp disappears with the instance, so hand the recording back inline (MP4, or sampled JPEG frames). */
function inlineRecording(out: any) {
  const budget = 3_000_000;
  try {
    if (out?.path && existsSync(out.path)) {
      const size = statSync(out.path).size;
      if (size <= budget) {
        const base64 = readFileSync(out.path).toString("base64");
        rmSync(out.path, { force: true });
        if (out.framesDir) rmSync(out.framesDir, { recursive: true, force: true });
        return { ...out, path: undefined, framesDir: undefined, base64, bytes: size };
      }
      return { ...out, note: `video is ${(size / 1e6).toFixed(1)} MB — too big to return from a Vercel function (4.5 MB cap); record a shorter clip or lower quality` };
    }
    if (out?.framesDir && existsSync(out.framesDir)) {
      const files = readdirSync(out.framesDir).filter((f) => f.endsWith(".jpg")).sort();
      const pick: string[] = [];
      let used = 0;
      const step = Math.max(1, Math.ceil(files.length / 12));
      for (let i = 0; i < files.length; i += step) {
        const b = readFileSync(join(out.framesDir, files[i]));
        if (used + b.length * 1.37 > budget) break;
        used += b.length * 1.37;
        pick.push(b.toString("base64"));
      }
      rmSync(out.framesDir, { recursive: true, force: true });
      return { ...out, framesDir: undefined, mime: "image/jpeg", sampledFrames: pick, note: "ffmpeg unavailable — returning up to 12 sampled JPEG frames" };
    }
  } catch {
    /* fall through */
  }
  return out;
}

async function runSteps(driver: RequestDriver, steps: Step[], stopOnError = true) {
  if (!Array.isArray(steps) || !steps.length) throw new Error("batch needs args.steps: [{ cmd, args }, …]");
  if (steps.length > MAX_STEPS) throw new Error(`batch is limited to ${MAX_STEPS} steps`);
  const out: { cmd: string; ok: boolean; ms: number; result?: unknown; error?: string }[] = [];
  for (const s of steps) {
    const t0 = Date.now();
    try {
      if (s?.cmd === "wait") {
        // batch-only pseudo-step: { cmd: "wait", args: { ms?: number } } (max 30 s), then waits for the page to finish loading
        const ms = Math.min(30_000, Math.max(0, Number((s.args as any)?.ms ?? 1000)));
        await driver.settle(ms);
        out.push({ cmd: "wait", ok: true, ms: Date.now() - t0, result: { waitedMs: ms, url: driver.pageUrl() } });
        continue;
      }
      if (!(COMMANDS as readonly string[]).includes(s?.cmd)) throw new Error(`unknown command "${s?.cmd}"`);
      const args: any = s.args ?? {};
      const result = await driver.exec(s.cmd as CommandName, args);
      if (s.cmd === "click" || (s.cmd === "type" && args.submit)) await driver.settle();
      out.push({ cmd: s.cmd, ok: true, ms: Date.now() - t0, result });
    } catch (e: any) {
      out.push({ cmd: s?.cmd, ok: false, ms: Date.now() - t0, error: e?.message ?? String(e) });
      if (stopOnError) break;
    }
  }
  return { steps: out, ok: out.every((s) => s.ok), pageUrl: driver.pageUrl() };
}

// ---------------------------------------------------------------- MCP (stateless streamable HTTP)
const stepSchema = z.object({
  cmd: z.enum([...COMMANDS, "wait"] as unknown as [string, ...string[]]).describe('A PandaForge command, or "wait" ({ ms }) to pause for slow pages'),
  args: z.record(z.string(), z.any()).optional(),
});

function mcpServer(driver: RequestDriver): McpServer {
  const server = createMcpServer(driver, { stateless: true });
  server.registerTool(
    "batch",
    {
      description:
        "Run several PandaForge commands in ONE browser session (this serverless bridge starts a fresh browser per MCP call, so use batch for multi-step flows: navigate → snapshot → click → markdown…). Returns each step's result.",
      inputSchema: { steps: z.array(stepSchema).min(1).max(MAX_STEPS), stopOnError: z.boolean().optional() },
    },
    async (a) => {
      try {
        const r = await runSteps(driver, a.steps as Step[], a.stopOnError ?? true);
        const content: ({ type: "text"; text: string } | { type: "image"; data: string; mimeType: string })[] = [];
        for (const s of r.steps) {
          const res: any = s.result;
          if (s.ok && s.cmd === "screenshot" && res?.base64) {
            content.push({ type: "text", text: `[${s.cmd}] ok (${s.ms}ms)` }, { type: "image", data: res.base64, mimeType: res.mime });
          } else if (s.ok && s.cmd === "snapshot") content.push({ type: "text", text: `[snapshot] ${res.title}\n${res.url}\n\n${res.text}` });
          else if (s.ok && s.cmd === "markdown") content.push({ type: "text", text: `[markdown]\n${res.markdown}` });
          else content.push({ type: "text", text: `[${s.cmd}] ${s.ok ? "ok" : "ERROR"} (${s.ms}ms)\n${s.ok ? JSON.stringify(res, null, 2) : s.error}` });
        }
        content.push({ type: "text", text: `final page: ${r.pageUrl ?? "(none)"}` });
        return { content, isError: !r.ok };
      } catch (e: any) {
        return { content: [{ type: "text", text: `PandaForge error: ${e?.message ?? e}` }], isError: true };
      }
    },
  );
  return server;
}

async function handleMcp(req: IncomingMessage, res: ServerResponse, cleanup: (p: Promise<unknown>) => void) {
  if (req.method !== "POST") {
    res.writeHead(405, { "content-type": "application/json", allow: "POST" });
    return res.end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32000, message: "This serverless bridge runs MCP in stateless mode: POST only (no SSE stream / sessions)." }, id: null }));
  }
  const body = await readBody(req);
  const driver = new RequestDriver();
  const server = mcpServer(driver);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, body);
  } finally {
    cleanup(Promise.allSettled([driver.close(), transport.close(), server.close()]));
  }
}

// ---------------------------------------------------------------- main handler
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  cors(res);
  if (req.method === "OPTIONS") return res.writeHead(204).end();
  const url = new URL(req.url ?? "/", "http://x");
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const pending: Promise<unknown>[] = [];
  const cleanup = (p: Promise<unknown>) => {
    pending.push(p);
    import("@vercel/functions").then((m) => m.waitUntil(p)).catch(() => {});
  };
  try {
    if (path === "/" || path === "/health" || path === "/api/health") {
      const base = { ok: true, name: "pandaforge-bridge", version: VERSION, protocol: PROTOCOL_VERSION, mode: "serverless", runtime: "vercel", auth: true, configured: !!token() };
      if (!tokenOk(req)) return send(res, 200, base);
      return send(res, 200, {
        ...base,
        driver: { mode: "serverless", connected: false, perRequestBrowser: true },
        features: { websocket: false, mcpSessions: false, persistentTabs: false, batch: true, maxDurationSec: MAX_DURATION, maxResponseMB: 4.5 },
        commands: [...COMMANDS, "batch"],
        region: process.env.VERCEL_REGION,
      });
    }
    if (!token()) return send(res, 503, { ok: false, error: "PANDAFORGE_TOKEN is not set on the bridge project" });
    if (path === "/ws" || path === "/ext") {
      return send(res, 426, { ok: false, error: "WebSockets are not available on the Vercel serverless bridge. Use POST /api/command (HTTP) or POST /mcp. For live WS/extension mode run the Docker bridge." });
    }
    if (!tokenOk(req)) return send(res, 401, { ok: false, error: "bad or missing token (Authorization: Bearer <PANDAFORGE_TOKEN>)" });

    if (path === "/api/command" && req.method === "POST") {
      const body = await readBody(req).catch(() => null);
      const cmd = body?.cmd;
      if (cmd !== "batch" && !(COMMANDS as readonly string[]).includes(cmd)) return send(res, 400, { ok: false, error: `unknown command "${cmd}". Known: ${[...COMMANDS, "batch"].join(", ")}` });
      const driver = new RequestDriver();
      try {
        // Stateless helper: `url` re-opens a page before the command, so snapshot/markdown/screenshot work on their own.
        if (body.url && cmd !== "navigate") await driver.exec("navigate", { url: String(body.url), waitUntil: body.waitUntil ?? "load" });
        const result = cmd === "batch" ? await runSteps(driver, body.args?.steps, body.args?.stopOnError ?? true) : await driver.exec(cmd, body.args ?? {});
        if (cmd === "click" || (cmd === "type" && body.args?.submit)) await driver.settle(); // so pageUrl reflects where the click went
        const ok = cmd === "batch" ? (result as any).ok : true;
        return send(res, 200, { ok, result, pageUrl: driver.pageUrl(), events: driver.events, ...(ok ? {} : { error: "one or more batch steps failed" }) });
      } catch (e: any) {
        return send(res, 500, { ok: false, error: e?.message ?? String(e), pageUrl: driver.pageUrl(), events: driver.events });
      } finally {
        cleanup(driver.close());
      }
    }
    if (path === "/api/events") return send(res, 200, { ok: true, events: [], serverless: true, note: "no persistent event stream on the serverless bridge; events come back with each /api/command response" });
    if (path === "/api/sessions") return send(res, 200, { ok: true, driver: { mode: "serverless", connected: false }, clients: [], mcpSessions: [] });
    if (path === "/mcp") return await handleMcp(req, res, cleanup);
    return send(res, 404, { ok: false, error: "not found" });
  } catch (e: any) {
    console.error("[pandaforge]", e);
    if (!res.headersSent) send(res, 500, { ok: false, error: e?.message ?? String(e) });
  } finally {
    // locally (no waitUntil) make sure browsers die before the next request
    if (!process.env.VERCEL) await Promise.allSettled(pending);
  }
}
