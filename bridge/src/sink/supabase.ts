import { randomUUID } from "node:crypto";
/**
 * Optional Supabase sink: mirrors bridge activity into Postgres + Storage.
 *   - sessions row per bridge run
 *   - events (console / network / action / log) batched into public.events
 *   - artifacts: screenshots, HAR exports and recordings uploaded to the private `artifacts` bucket
 *     at `<owner>/<session>/<kind>/<file>` with a row in public.artifacts
 *
 * Enabled only when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY + PANDAFORGE_SUPABASE_OWNER_ID are set.
 * Never throws into the bridge: every failure is logged (rate-limited) and dropped.
 */
import { existsSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { basename, extname } from "node:path";
import type { BusEvent } from "../bus";
import { log } from "../log";

/** The subset of a supabase-js client the sink uses (makes it trivially mockable). */
export interface SinkClient {
  from(table: string): any;
  storage: { from(bucket: string): { upload(path: string, body: Buffer | Uint8Array | string, opts: { contentType: string; upsert?: boolean }): PromiseLike<{ data?: unknown; error: { message: string } | null }> } };
}

export interface SinkOptions {
  ownerId: string;
  bucket: string;
  topics: Set<string>;
  flushMs: number;
  batchSize: number;
  maxQueue: number;
  uploads: boolean;
  logTypedText: boolean;
  logBodies: boolean;
}

export interface SinkEnv {
  url: string;
  serviceRoleKey: string;
  options: SinkOptions;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SENSITIVE_HEADERS = new Set(["authorization", "proxy-authorization", "cookie", "set-cookie", "x-api-key", "x-auth-token", "x-csrf-token", "x-xsrf-token"]);

/** Parse env → sink config, or null when the sink should stay off (the default). */
export function sinkEnvFromProcess(env: NodeJS.ProcessEnv = process.env): SinkEnv | null {
  const url = env.SUPABASE_URL?.trim();
  const serviceRoleKey = (env.SUPABASE_SERVICE_ROLE_KEY ?? env.SUPABASE_SECRET_KEY)?.trim();
  if (!url || !serviceRoleKey) return null;
  const ownerId = env.PANDAFORGE_SUPABASE_OWNER_ID?.trim() ?? "";
  if (!UUID.test(ownerId)) {
    log.warn("Supabase sink: SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY set but PANDAFORGE_SUPABASE_OWNER_ID is missing or not a UUID — sink disabled. Set it to your auth.users id.");
    return null;
  }
  const flag = (v: string | undefined, d: boolean) => (v === undefined || v === "" ? d : /^(1|true|yes|on)$/i.test(v));
  return {
    url,
    serviceRoleKey,
    options: {
      ownerId,
      bucket: env.PANDAFORGE_SUPABASE_BUCKET || "artifacts",
      topics: new Set((env.PANDAFORGE_SUPABASE_EVENTS ?? "console,network,action,log").split(",").map((s) => s.trim()).filter(Boolean)),
      flushMs: Number(env.PANDAFORGE_SUPABASE_FLUSH_MS ?? 1000),
      batchSize: Number(env.PANDAFORGE_SUPABASE_BATCH ?? 100),
      maxQueue: Number(env.PANDAFORGE_SUPABASE_MAX_QUEUE ?? 5000),
      uploads: flag(env.PANDAFORGE_SUPABASE_UPLOADS, true),
      logTypedText: flag(env.PANDAFORGE_SUPABASE_LOG_TYPED_TEXT, false),
      logBodies: flag(env.PANDAFORGE_SUPABASE_LOG_BODIES, false),
    },
  };
}

interface EventRow {
  session_id: string;
  owner_id: string;
  kind: "console" | "network" | "action" | "log" | "status";
  level: string | null;
  data: unknown;
}

const clip = (s: unknown, n = 4000) => {
  const t = typeof s === "string" ? s : JSON.stringify(s ?? "");
  return t.length > n ? t.slice(0, n) + "…" : t;
};

function redactHeaders(h?: Record<string, string>) {
  if (!h) return h;
  return Object.fromEntries(Object.entries(h).map(([k, v]) => [k, SENSITIVE_HEADERS.has(k.toLowerCase()) ? "[redacted]" : v]));
}

const MIME_BY_EXT: Record<string, string> = { ".mp4": "video/mp4", ".webm": "video/webm", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".json": "application/json", ".har": "application/json" };

export class SupabaseSink {
  sessionId?: string;
  private queue: EventRow[] = [];
  private timer?: NodeJS.Timeout;
  private pending = new Set<Promise<unknown>>();
  private flushing?: Promise<void>;
  private lastErrorLog = 0;
  private disabled = false;
  readonly counters = { sent: 0, dropped: 0, uploads: 0, uploadErrors: 0, errors: 0 };

  constructor(
    private client: SinkClient,
    private opts: SinkOptions,
    private info: { mode: string; host?: string; agent?: string; meta?: Record<string, unknown> },
  ) {}

  /** Insert the session row. On failure the sink disables itself and the bridge keeps running. */
  async start(): Promise<boolean> {
    try {
      // id generated here, so no read-back is needed (works with return=minimal and any PostgREST response shape)
      const id = randomUUID();
      const { error } = await this.client
        .from("sessions")
        .insert({ id, owner_id: this.opts.ownerId, mode: this.info.mode, bridge_host: this.info.host ?? null, agent: this.info.agent ?? null, meta: this.info.meta ?? {} });
      if (error) throw new Error(error.message);
      this.sessionId = id;
      this.timer = setInterval(() => void this.flush(), this.opts.flushMs);
      this.timer.unref?.();
      log.ok(`Supabase sink on → session ${this.sessionId} (bucket "${this.opts.bucket}")`);
      return true;
    } catch (e: any) {
      this.disabled = true;
      log.warn(`Supabase sink disabled: could not create session (${e?.message ?? e}). Did you apply supabase/migrations?`);
      return false;
    }
  }

  get enabled() {
    return !this.disabled && !!this.sessionId;
  }

  /** Bus subscriber: console / network / log events. Frames and record chunks are never persisted. */
  onBusEvent = (ev: BusEvent) => {
    if (!this.enabled || !this.opts.topics.has(ev.topic)) return;
    const d: any = ev.data ?? {};
    if (ev.topic === "console") this.enqueue("console", d.level ?? "log", { ...d, text: clip(d.text) });
    else if (ev.topic === "network") {
      const level = d.failed ? "error" : (d.status ?? 0) >= 400 ? "warn" : "info";
      const data = { ...d, requestHeaders: redactHeaders(d.requestHeaders), responseHeaders: redactHeaders(d.responseHeaders) };
      if (!this.opts.logBodies) delete data.requestBody;
      this.enqueue("network", level, data);
    } else if (ev.topic === "log") this.enqueue("log", d.level ?? "info", { msg: clip(d.msg ?? d, 2000) });
    else if (ev.topic === "status") this.enqueue("status", null, d);
  };

  /** Called by the bridge after each command. Records an action event and uploads artifacts in the background. */
  recordCommand(cmd: string, args: any, outcome: { ok: boolean; result?: any; error?: string; ms: number }) {
    if (!this.enabled) return;
    if (this.opts.topics.has("action")) {
      this.enqueue("action", outcome.ok ? "ok" : "error", {
        cmd,
        args: this.redactArgs(cmd, args),
        ok: outcome.ok,
        error: outcome.error,
        ms: outcome.ms,
        summary: outcome.ok ? summarize(cmd, outcome.result) : undefined,
      });
    }
    if (outcome.ok && this.opts.uploads) {
      const p = this.uploadFor(cmd, args, outcome.result).catch((e) => this.complain(`artifact upload failed: ${e?.message ?? e}`, "uploadErrors"));
      this.pending.add(p);
      p.finally(() => this.pending.delete(p));
    }
  }

  private redactArgs(cmd: string, args: any) {
    if (!args || typeof args !== "object") return args;
    const a = { ...args };
    if (cmd === "type" && typeof a.text === "string" && !this.opts.logTypedText) a.text = `[${a.text.length} chars redacted]`;
    return a;
  }

  private enqueue(kind: EventRow["kind"], level: string | null, data: unknown) {
    if (this.queue.length >= this.opts.maxQueue) {
      this.counters.dropped++;
      return;
    }
    this.queue.push({ session_id: this.sessionId!, owner_id: this.opts.ownerId, kind, level, data });
    if (this.queue.length >= this.opts.batchSize) void this.flush();
  }

  async flush(): Promise<void> {
    if (this.flushing) return this.flushing;
    if (!this.queue.length) return;
    this.flushing = (async () => {
      while (this.queue.length) {
        const batch = this.queue.splice(0, this.opts.batchSize);
        try {
          const { error } = await this.client.from("events").insert(batch);
          if (error) throw new Error(error.message);
          this.counters.sent += batch.length;
        } catch (e: any) {
          this.counters.dropped += batch.length;
          this.complain(`events insert failed (${batch.length} dropped): ${e?.message ?? e}`);
          break;
        }
      }
    })().finally(() => (this.flushing = undefined));
    return this.flushing;
  }

  private path(kind: string, file: string) {
    return `${this.opts.ownerId}/${this.sessionId}/${kind}/${file}`;
  }

  private async put(kind: "screenshot" | "video" | "har", file: string, body: Buffer, mime: string, meta: Record<string, unknown>) {
    const path = this.path(kind === "screenshot" ? "screenshots" : kind === "video" ? "videos" : "har", file);
    const { error } = await this.client.storage.from(this.opts.bucket).upload(path, body, { contentType: mime, upsert: false });
    if (error) throw new Error(error.message);
    const ins = await this.client.from("artifacts").insert({ session_id: this.sessionId, owner_id: this.opts.ownerId, kind, bucket: this.opts.bucket, path, mime, bytes: body.length, meta });
    if (ins?.error) throw new Error(ins.error.message);
    this.counters.uploads++;
    return path;
  }

  private async uploadFor(cmd: string, args: any, result: any) {
    const ts = new Date().toISOString().replace(/[:.]/g, "-");
    if (cmd === "screenshot" && typeof result?.base64 === "string") {
      const mime = result.mime ?? "image/png";
      const ext = mime.includes("jpeg") ? "jpg" : "png";
      await this.put("screenshot", `${ts}-${args?.kind ?? "viewport"}.${ext}`, Buffer.from(result.base64, "base64"), mime, {
        kind: args?.kind ?? "viewport",
        width: result.width,
        height: result.height,
        annotations: result.annotations,
      });
    } else if (cmd === "har_export" && result?.log) {
      await this.put("har", `${ts}.har.json`, Buffer.from(JSON.stringify(result)), "application/json", { entries: result.log.entries?.length ?? 0 });
    } else if (cmd === "record_stop" && typeof result?.path === "string" && existsSync(result.path)) {
      const st = await stat(result.path);
      const file = basename(result.path);
      const mime = result.mime ?? MIME_BY_EXT[extname(file).toLowerCase()] ?? "application/octet-stream";
      await this.put("video", file, await readFile(result.path), mime, { durationMs: result.durationMs, frames: result.frames, localPath: result.path, bytesOnDisk: st.size });
    }
  }

  private complain(msg: string, counter: "errors" | "uploadErrors" = "errors") {
    this.counters[counter]++;
    const now = Date.now();
    if (now - this.lastErrorLog > 10000) {
      this.lastErrorLog = now;
      log.warn(`Supabase sink: ${msg}`);
    }
  }

  stats() {
    return { enabled: this.enabled, sessionId: this.sessionId, queued: this.queue.length, pendingUploads: this.pending.size, ...this.counters };
  }

  /** Flush everything, wait for uploads, stamp ended_at. */
  async close() {
    if (this.timer) clearInterval(this.timer);
    if (!this.sessionId || this.disabled) return;
    await Promise.allSettled([...this.pending]);
    await this.flush();
    try {
      const { error } = await this.client.from("sessions").update({ ended_at: new Date().toISOString() }).eq("id", this.sessionId);
      if (error) throw new Error(error.message);
    } catch (e: any) {
      this.complain(`could not close session: ${e?.message ?? e}`);
    }
    this.disabled = true;
  }
}

function summarize(cmd: string, r: any) {
  if (!r || typeof r !== "object") return r;
  switch (cmd) {
    case "snapshot":
      return { url: r.url, title: r.title, refCount: r.refCount, truncated: r.truncated };
    case "markdown":
      return { url: r.url, title: r.title, chars: r.markdown?.length, chunks: r.chunks?.length };
    case "screenshot":
      return { mime: r.mime, bytes: r.base64 ? Math.round((r.base64.length * 3) / 4) : undefined, annotations: r.annotations?.length };
    case "har_export":
      return { entries: r.log?.entries?.length };
    case "console_logs":
    case "network_log":
      return { entries: r.entries?.length };
    default: {
      const s = JSON.stringify(r);
      return s.length > 2000 ? { truncated: s.slice(0, 2000) } : r;
    }
  }
}

/** Build the sink from env (lazy-loads supabase-js). Returns null when disabled or on failure. */
export async function createSupabaseSinkFromEnv(info: { mode: string; host?: string; agent?: string; meta?: Record<string, unknown> }, env = process.env): Promise<SupabaseSink | null> {
  const cfg = sinkEnvFromProcess(env);
  if (!cfg) return null;
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const client = createClient(cfg.url, cfg.serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    const sink = new SupabaseSink(client as unknown as SinkClient, cfg.options, info);
    return (await sink.start()) ? sink : null;
  } catch (e: any) {
    log.warn(`Supabase sink disabled: ${e?.message ?? e}`);
    return null;
  }
}
