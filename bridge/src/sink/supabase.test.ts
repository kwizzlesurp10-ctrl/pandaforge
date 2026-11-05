/** Unit tests for the Supabase sink with a mocked supabase-js client (no network, no Docker). */
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { CommandArgs, CommandName } from "@pandaforge/core/protocol";
import { createBridge } from "../app";
import { bus } from "../bus";
import type { Config } from "../config";
import type { Driver } from "../drivers/types";
import { SupabaseSink, sinkEnvFromProcess, type SinkClient, type SinkOptions } from "./supabase";

const OWNER = "11111111-1111-4111-8111-111111111111";

function mockClient(opts: { failInserts?: boolean; failSession?: boolean } = {}) {
  const calls = { inserts: [] as { table: string; rows: any }[], updates: [] as any[], uploads: [] as { bucket: string; path: string; bytes: number; contentType: string }[] };
  const client: SinkClient = {
    from(table: string) {
      return {
        insert(rows: any) {
          calls.inserts.push({ table, rows });
          const err = (table === "sessions" && opts.failSession) || (table !== "sessions" && opts.failInserts) ? { message: "boom" } : null;
          const res = { data: err ? null : { id: "22222222-2222-4222-8222-222222222222" }, error: err };
          return Object.assign(Promise.resolve(res), { select: () => ({ single: () => Promise.resolve(res) }) });
        },
        update(values: any) {
          return { eq: (col: string, val: string) => (calls.updates.push({ table, values, col, val }), Promise.resolve({ error: null })) };
        },
      };
    },
    storage: {
      from(bucket: string) {
        return {
          upload: async (path: string, body: Buffer | Uint8Array | string, o: { contentType: string }) => {
            calls.uploads.push({ bucket, path, bytes: typeof body === "string" ? body.length : body.length, contentType: o.contentType });
            return { data: { path }, error: null };
          },
        };
      },
    },
  };
  return { client, calls };
}

const options = (o: Partial<SinkOptions> = {}): SinkOptions => ({
  ownerId: OWNER,
  bucket: "artifacts",
  topics: new Set(["console", "network", "action", "log"]),
  flushMs: 60_000,
  batchSize: 100,
  maxQueue: 5000,
  uploads: true,
  logTypedText: false,
  logBodies: false,
  ...o,
});

test("env: off by default, needs URL + service key + owner uuid", () => {
  assert.equal(sinkEnvFromProcess({}), null);
  assert.equal(sinkEnvFromProcess({ SUPABASE_URL: "http://x" }), null);
  assert.equal(sinkEnvFromProcess({ SUPABASE_URL: "http://x", SUPABASE_SERVICE_ROLE_KEY: "k" }), null, "owner id required");
  assert.equal(sinkEnvFromProcess({ SUPABASE_URL: "http://x", SUPABASE_SERVICE_ROLE_KEY: "k", PANDAFORGE_SUPABASE_OWNER_ID: "nope" }), null);
  const cfg = sinkEnvFromProcess({ SUPABASE_URL: "http://x", SUPABASE_SERVICE_ROLE_KEY: "k", PANDAFORGE_SUPABASE_OWNER_ID: OWNER, PANDAFORGE_SUPABASE_EVENTS: "console,action" });
  assert.ok(cfg);
  assert.deepEqual([...cfg!.options.topics], ["console", "action"]);
  assert.equal(cfg!.options.bucket, "artifacts");
});

test("session row, batched events, header + typed-text redaction, close stamps ended_at", async () => {
  const { client, calls } = mockClient();
  const sink = new SupabaseSink(client, options(), { mode: "launch", host: "box" });
  assert.equal(await sink.start(), true);
  assert.equal(calls.inserts[0].table, "sessions");
  assert.equal(calls.inserts[0].rows.owner_id, OWNER);

  sink.onBusEvent({ seq: 1, ts: 1, topic: "console", data: { level: "warn", text: "careful" } });
  sink.onBusEvent({ seq: 2, ts: 2, topic: "network", data: { id: "n1", method: "POST", url: "https://a/b", status: 500, requestHeaders: { Authorization: "Bearer s3cret", accept: "*/*" }, requestBody: "password=hunter2" } });
  sink.onBusEvent({ seq: 3, ts: 3, topic: "frame", data: { data: "jpeg" } }); // never persisted
  sink.recordCommand("type", { ref: "@e1", text: "hunter2" }, { ok: true, result: { typed: 7 }, ms: 5 });
  await sink.flush();

  const events = calls.inserts.filter((c) => c.table === "events").flatMap((c) => c.rows);
  assert.deepEqual(events.map((e) => e.kind), ["console", "network", "action"]);
  assert.ok(events.every((e) => e.owner_id === OWNER && e.session_id === sink.sessionId));
  const net = events[1];
  assert.equal(net.level, "warn");
  assert.equal(net.data.requestHeaders.Authorization, "[redacted]");
  assert.equal(net.data.requestHeaders.accept, "*/*");
  assert.equal(net.data.requestBody, undefined, "bodies dropped by default");
  assert.equal(events[2].data.args.text, "[7 chars redacted]");
  assert.ok(!JSON.stringify(events).includes("hunter2"), "no secrets leak");

  await sink.close();
  assert.equal(calls.updates[0].table, "sessions");
  assert.ok(calls.updates[0].values.ended_at);
  assert.equal(sink.enabled, false);
});

test("artifacts: screenshot, HAR and recording uploaded under <owner>/<session>/ with metadata rows", async () => {
  const { client, calls } = mockClient();
  const sink = new SupabaseSink(client, options(), { mode: "launch" });
  await sink.start();
  const png = Buffer.from("89504e470d0a1a0a", "hex").toString("base64");
  sink.recordCommand("screenshot", { kind: "annotated" }, { ok: true, result: { mime: "image/png", base64: png, annotations: [{ ref: "@e1" }] }, ms: 9 });
  sink.recordCommand("har_export", {}, { ok: true, result: { log: { entries: [{}, {}] } }, ms: 1 });
  const dir = mkdtempSync(join(tmpdir(), "pf-sink-"));
  const mp4 = join(dir, "pf-test.mp4");
  writeFileSync(mp4, Buffer.alloc(1024));
  sink.recordCommand("record_stop", {}, { ok: true, result: { path: mp4, mime: "video/mp4", frames: 12, durationMs: 800 }, ms: 3 });
  sink.recordCommand("snapshot", {}, { ok: true, result: { url: "u", title: "t", refCount: 3, text: "…" }, ms: 2 }); // no upload
  await sink.close();

  assert.equal(calls.uploads.length, 3);
  const prefix = `${OWNER}/${sink.sessionId}/`;
  assert.ok(calls.uploads.every((u) => u.bucket === "artifacts" && u.path.startsWith(prefix)));
  assert.deepEqual(calls.uploads.map((u) => u.path.split("/")[2]).sort(), ["har", "screenshots", "videos"]);
  assert.equal(calls.uploads.find((u) => u.path.includes("/videos/"))!.contentType, "video/mp4");
  const arts = calls.inserts.filter((c) => c.table === "artifacts").map((c) => c.rows);
  assert.deepEqual(arts.map((a) => a.kind).sort(), ["har", "screenshot", "video"]);
  assert.equal(arts.find((a) => a.kind === "video").bytes, 1024);
  const action = calls.inserts.filter((c) => c.table === "events").flatMap((c) => c.rows).find((e) => e.data.cmd === "screenshot");
  assert.ok(!JSON.stringify(action).includes(png), "screenshot base64 is summarized, not stored in events");
  assert.equal(sink.stats().uploads, 3);
});

test("failures never throw: session failure disables sink; insert failures drop + count", async () => {
  const bad = mockClient({ failSession: true });
  const s1 = new SupabaseSink(bad.client, options(), { mode: "launch" });
  assert.equal(await s1.start(), false);
  s1.recordCommand("click", {}, { ok: true, result: {}, ms: 1 }); // no-op
  assert.equal(bad.calls.inserts.length, 1);

  const flaky = mockClient({ failInserts: true });
  const s2 = new SupabaseSink(flaky.client, options(), { mode: "launch" });
  await s2.start();
  s2.onBusEvent({ seq: 1, ts: 1, topic: "console", data: { level: "log", text: "x" } });
  await s2.flush();
  assert.equal(s2.stats().dropped, 1);
  s2.recordCommand("screenshot", {}, { ok: true, result: { mime: "image/png", base64: "AAAA" }, ms: 1 });
  await s2.close(); // artifact row insert fails → counted, not thrown
  assert.equal(s2.stats().uploadErrors, 1);
});

test("bridge integration: /api/command results unchanged, sink sees actions + artifacts, /health reports it", async () => {
  const fakeDriver: Driver = {
    mode: "launch",
    async start() {},
    async close() {},
    async exec<C extends CommandName>(cmd: C, _args: CommandArgs[C]) {
      if (cmd === "screenshot") return { mime: "image/png", base64: "iVBORw0KGgo=" };
      if (cmd === "click") throw new Error("no element");
      return { ok: true };
    },
    info: () => ({ mode: "launch" }),
  };
  const cfg = { mode: "launch", host: "127.0.0.1", port: 0, token: "" } as unknown as Config;
  const { client, calls } = mockClient();
  const sink = new SupabaseSink(client, options(), { mode: "launch" });
  await sink.start();
  const bridge = createBridge(cfg, fakeDriver, { sink });
  await new Promise<void>((r) => bridge.http.listen(0, "127.0.0.1", () => r()));
  const port = (bridge.http.address() as any).port;
  const post = (body: unknown) => fetch(`http://127.0.0.1:${port}/api/command`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json() as any);
  try {
    const shot = await post({ cmd: "screenshot", args: { kind: "viewport" } });
    assert.equal(shot.ok, true);
    assert.equal(shot.result.base64, "iVBORw0KGgo=", "response untouched by the sink");
    const click = await post({ cmd: "click", args: { text: "nope" } });
    assert.equal(click.ok, false);
    bus.publish("console", { level: "error", text: "page blew up", source: "playwright" });
    const health = await fetch(`http://127.0.0.1:${port}/health`).then((r) => r.json() as any);
    assert.equal(health.supabase.enabled, true);
  } finally {
    await bridge.close();
    await sink.close();
  }
  const events = calls.inserts.filter((c) => c.table === "events").flatMap((c) => c.rows);
  assert.ok(events.some((e) => e.kind === "action" && e.data.cmd === "screenshot" && e.data.ok));
  assert.ok(events.some((e) => e.kind === "action" && e.data.cmd === "click" && e.data.error === "no element"));
  assert.ok(events.some((e) => e.kind === "console" && e.data.text === "page blew up"));
  assert.equal(calls.uploads.length, 1);
});

test("bridge without a sink behaves exactly as before", async () => {
  const cfg = { mode: "launch", host: "127.0.0.1", port: 0, token: "" } as unknown as Config;
  const driver: Driver = { mode: "launch", start: async () => {}, close: async () => {}, exec: async () => ({ fine: true }), info: () => ({}) };
  const bridge = createBridge(cfg, driver);
  await new Promise<void>((r) => bridge.http.listen(0, "127.0.0.1", () => r()));
  const port = (bridge.http.address() as any).port;
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/command`, { method: "POST", body: JSON.stringify({ cmd: "tabs" }) }).then((x) => x.json() as any);
    assert.deepEqual(r, { ok: true, result: { fine: true } });
    const h = await fetch(`http://127.0.0.1:${port}/health`).then((x) => x.json() as any);
    assert.deepEqual(h.supabase, { enabled: false });
  } finally {
    await bridge.close();
  }
});

test("real supabase-js client against a fake PostgREST/Storage server (wire-level shapes)", async () => {
  const { createServer } = await import("node:http");
  const { createSupabaseSinkFromEnv } = await import("./supabase");
  const seen: { method: string; url: string; body: string; auth?: string }[] = [];
  const srv = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      seen.push({ method: req.method!, url: req.url!, body, auth: req.headers.authorization });
      if (req.url!.startsWith("/rest/v1/sessions") && req.method === "POST") {
        res.writeHead(201, { "content-type": "application/json" });
        return res.end(""); // return=minimal: the sink must not depend on a read-back
      }
      if (req.url!.startsWith("/storage/v1/object/")) {
        res.writeHead(200, { "content-type": "application/json" });
        return res.end(JSON.stringify({ Key: req.url!.replace("/storage/v1/object/", ""), Id: "x" }));
      }
      res.writeHead(201, { "content-type": "application/json" }).end("");
    });
  });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", () => r()));
  const url = `http://127.0.0.1:${(srv.address() as any).port}`;
  try {
    const sink = await createSupabaseSinkFromEnv({ mode: "attach" }, { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: "service-key", PANDAFORGE_SUPABASE_OWNER_ID: OWNER });
    assert.ok(sink, "sink created with the real client");
    sink!.onBusEvent({ seq: 1, ts: 1, topic: "log", data: { level: "ok", msg: "✔ navigate" } });
    sink!.recordCommand("screenshot", { kind: "viewport" }, { ok: true, result: { mime: "image/png", base64: "iVBORw0KGgo=" }, ms: 3 });
    await sink!.close();
  } finally {
    srv.close();
  }
  const by = (m: string, p: string) => seen.filter((s) => s.method === m && s.url.startsWith(p));
  assert.equal(by("POST", "/rest/v1/sessions").length, 1);
  assert.match(by("POST", "/rest/v1/sessions")[0].body, /"mode":"attach"/);
  const sid = JSON.parse(by("POST", "/rest/v1/sessions")[0].body).id as string;
  assert.match(sid, /^[0-9a-f-]{36}$/, "session id generated client-side");
  assert.ok(by("POST", "/rest/v1/events").length >= 1);
  const up = by("POST", `/storage/v1/object/artifacts/${OWNER}/${sid}/screenshots/`);
  assert.equal(up.length, 1, "storage upload hits the private bucket under the owner folder");
  assert.equal(by("POST", "/rest/v1/artifacts").length, 1);
  assert.match(by("PATCH", "/rest/v1/sessions")[0].url, new RegExp(`id=eq\\.${sid}`));
  assert.ok(seen.every((s) => s.auth === "Bearer service-key"), "service-role key used as bearer");
});
