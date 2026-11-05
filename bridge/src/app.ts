import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import { COMMANDS, PROTOCOL_VERSION, type CommandName, type WireMsg } from "@pandaforge/core/protocol";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import { bus } from "./bus";
import type { Config } from "./config";
import { ExtensionDriver } from "./drivers/extension";
import type { Driver } from "./drivers/types";
import { log } from "./log";
import { createMcpServer } from "./mcp/tools";
import type { SupabaseSink } from "./sink/supabase";

const VERSION = "0.1.0";

export function tokenOk(cfg: Config, req: IncomingMessage): boolean {
  if (!cfg.token) return true;
  const url = new URL(req.url ?? "/", "http://x");
  const auth = req.headers.authorization?.replace(/^Bearer\s+/i, "") ?? url.searchParams.get("token") ?? (req.headers["x-pandaforge-token"] as string | undefined) ?? "";
  const a = Buffer.from(auth);
  const b = Buffer.from(cfg.token);
  return a.length === b.length && timingSafeEqual(a, b);
}

function readBody(req: IncomingMessage, limit = 20 * 1024 * 1024): Promise<any> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > limit) {
        reject(new Error("body too large"));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      try {
        resolve(raw ? JSON.parse(raw) : undefined);
      } catch {
        reject(new Error("invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

function cors(res: ServerResponse) {
  res.setHeader("access-control-allow-origin", process.env.PANDAFORGE_CORS_ORIGIN ?? "*");
  res.setHeader("access-control-allow-headers", "authorization, content-type, mcp-session-id, mcp-protocol-version, last-event-id, x-pandaforge-token");
  res.setHeader("access-control-allow-methods", "GET, POST, DELETE, OPTIONS");
  res.setHeader("access-control-expose-headers", "mcp-session-id");
}

export interface BridgeOptions {
  /** Optional Supabase sink (see sink/supabase.ts). */
  sink?: SupabaseSink | null;
}

export function createBridge(cfg: Config, driver: Driver, opts: BridgeOptions = {}) {
  let sink = opts.sink ?? null;
  if (sink) bus.on("event", sink.onBusEvent);
  const setSink = (next: SupabaseSink | null) => {
    if (sink) bus.off("event", sink.onBusEvent);
    sink = next;
    if (sink) bus.on("event", sink.onBusEvent);
  };
  const started = Date.now();
  const clients = new Map<WebSocket, { id: string; topics: Set<string>; agent?: string; since: number }>();
  const mcpSessions = new Map<string, StreamableHTTPServerTransport>();

  const exec = async (cmd: string, args: unknown, tabId?: number) => {
    if (!(COMMANDS as readonly string[]).includes(cmd)) throw new Error(`unknown command "${cmd}". Known: ${COMMANDS.join(", ")}`);
    const t0 = Date.now();
    try {
      const result = await driver.exec(cmd as CommandName, (args ?? {}) as never, tabId);
      bus.publish("log", { level: "ok", msg: `✔ ${cmd} (${Date.now() - t0}ms)` });
      sink?.recordCommand(cmd, args, { ok: true, result, ms: Date.now() - t0 });
      return result;
    } catch (e: any) {
      bus.publish("log", { level: "error", msg: `✖ ${cmd}: ${e?.message ?? e}` });
      sink?.recordCommand(cmd, args, { ok: false, error: e?.message ?? String(e), ms: Date.now() - t0 });
      throw e;
    }
  };

  const http = createServer(async (req, res) => {
    cors(res);
    if (req.method === "OPTIONS") return res.writeHead(204).end();
    const url = new URL(req.url ?? "/", "http://x");
    try {
      if (url.pathname === "/" || url.pathname === "/health") {
        // public liveness probe; driver/session details (current URL, tabs) only with the token
        if (cfg.token && !tokenOk(cfg, req)) {
          return send(res, 200, { ok: true, name: "pandaforge-bridge", version: VERSION, protocol: PROTOCOL_VERSION, mode: driver.mode, auth: true });
        }
        return send(res, 200, {
          ok: true,
          name: "pandaforge-bridge",
          version: VERSION,
          protocol: PROTOCOL_VERSION,
          mode: driver.mode,
          driver: driver.info(),
          clients: clients.size,
          mcpSessions: mcpSessions.size,
          uptimeSec: Math.round((Date.now() - started) / 1000),
          auth: !!cfg.token,
          supabase: sink ? sink.stats() : { enabled: false },
        });
      }
      if (!tokenOk(cfg, req)) return send(res, 401, { ok: false, error: "bad or missing token (Authorization: Bearer <PANDAFORGE_TOKEN>)" });

      if (url.pathname === "/api/command" && req.method === "POST") {
        const body = await readBody(req);
        try {
          return send(res, 200, { ok: true, result: await exec(body?.cmd, body?.args, body?.tabId) });
        } catch (e: any) {
          return send(res, 500, { ok: false, error: e?.message ?? String(e) });
        }
      }
      if (url.pathname === "/api/events") {
        return send(res, 200, { ok: true, events: bus.since(Number(url.searchParams.get("since") ?? 0)) });
      }
      if (url.pathname === "/api/sessions") {
        return send(res, 200, {
          ok: true,
          driver: driver.info(),
          clients: [...clients.values()].map((c) => ({ id: c.id, agent: c.agent, topics: [...c.topics], since: c.since })),
          mcpSessions: [...mcpSessions.keys()],
        });
      }
      if (url.pathname === "/mcp") return handleMcp(req, res);
      return send(res, 404, { ok: false, error: "not found" });
    } catch (e: any) {
      log.error(e);
      if (!res.headersSent) send(res, 500, { ok: false, error: e?.message ?? String(e) });
    }
  });

  async function handleMcp(req: IncomingMessage, res: ServerResponse) {
    const sid = req.headers["mcp-session-id"] as string | undefined;
    const body = req.method === "POST" ? await readBody(req) : undefined;
    let transport = sid ? mcpSessions.get(sid) : undefined;
    if (!transport) {
      if (req.method !== "POST" || !isInitializeRequest(body)) {
        return send(res, 400, { jsonrpc: "2.0", error: { code: -32000, message: "No valid MCP session — send initialize first" }, id: null });
      }
      const t = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (id) => {
          mcpSessions.set(id, t);
          log.info(`MCP HTTP session ${id.slice(0, 8)} opened`);
        },
      });
      t.onclose = () => t.sessionId && mcpSessions.delete(t.sessionId);
      await createMcpServer(driver).connect(t);
      transport = t;
    }
    await transport.handleRequest(req, res, body);
  }

  // ---------------- WebSockets ----------------
  const wss = new WebSocketServer({ noServer: true, maxPayload: 512 * 1024 * 1024 });
  http.on("upgrade", (req, socket, head) => {
    const path = new URL(req.url ?? "/", "http://x").pathname;
    if (path !== "/ext" && path !== "/ws") return socket.destroy();
    wss.handleUpgrade(req, socket, head, (ws) => {
      if (!tokenOk(cfg, req)) return ws.close(4401, "unauthorized");
      if (path === "/ext") onExtension(ws);
      else onClient(ws);
    });
  });

  function onExtension(ws: WebSocket) {
    if (!(driver instanceof ExtensionDriver)) {
      ws.close(4409, `bridge is in ${driver.mode} mode; start it with PANDAFORGE_MODE=extension`);
      return;
    }
    driver.attachSocket(ws);
    log.ok("🧩 extension connected");
    ws.on("message", (raw) => {
      let msg: WireMsg;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      if (msg.kind === "hello") {
        driver.attachSocket(ws, msg.agent);
        log.info(`extension says hi: ${msg.agent}`);
      } else if (msg.kind === "response") driver.handleResponse(msg);
      else if (msg.kind === "event") bus.publish(msg.topic, msg.data);
      else if (msg.kind === "ping") ws.send(JSON.stringify({ kind: "pong" }));
    });
  }

  function onClient(ws: WebSocket) {
    const meta = { id: randomUUID().slice(0, 8), topics: new Set<string>(["log", "status"]), agent: undefined as string | undefined, since: Date.now() };
    clients.set(ws, meta);
    ws.send(JSON.stringify({ kind: "hello", role: "client", version: PROTOCOL_VERSION, agent: `pandaforge-bridge/${VERSION} (${driver.mode})` }));
    ws.on("message", async (raw) => {
      let msg: WireMsg;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return ws.send(JSON.stringify({ kind: "response", id: "?", ok: false, error: "invalid JSON" }));
      }
      if (msg.kind === "ping") return ws.send(JSON.stringify({ kind: "pong" }));
      if (msg.kind === "hello") meta.agent = msg.agent;
      if (msg.kind === "subscribe") msg.topics.forEach((t) => meta.topics.add(t));
      if (msg.kind === "request") {
        try {
          const result = await exec(msg.cmd, msg.args, msg.tabId);
          ws.send(JSON.stringify({ kind: "response", id: msg.id, ok: true, result }));
        } catch (e: any) {
          ws.send(JSON.stringify({ kind: "response", id: msg.id, ok: false, error: e?.message ?? String(e) }));
        }
      }
    });
    ws.on("close", () => clients.delete(ws));
  }

  bus.on("event", (ev) => {
    const payload = JSON.stringify({ kind: "event", topic: ev.topic, data: ev.data });
    for (const [ws, meta] of clients) if (meta.topics.has(ev.topic) && ws.readyState === ws.OPEN) ws.send(payload);
  });

  return {
    http,
    setSink,
    listen: () =>
      new Promise<void>((resolve, reject) => {
        http.once("error", reject);
        http.listen(cfg.port, cfg.host, () => {
          http.off("error", reject);
          resolve();
        });
      }),
    async close() {
      if (sink) bus.off("event", sink.onBusEvent);
      for (const t of mcpSessions.values()) await t.close().catch(() => {});
      wss.clients.forEach((c) => c.close(1001));
      await new Promise((r) => http.close(r));
    },
  };
}
