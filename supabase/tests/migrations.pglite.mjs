#!/usr/bin/env node
/**
 * Offline check of supabase/migrations using PGlite (Postgres in WASM) — no Docker needed.
 * Stubs the bits of a Supabase database the migrations touch (auth.users/auth.uid(), roles,
 * storage.buckets/objects/foldername, the supabase_realtime publication), applies every migration,
 * then exercises RLS as two different users.
 *   node supabase/tests/migrations.pglite.mjs
 * For the real thing: `supabase start && supabase db reset` (needs Docker).
 */
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";

const dir = resolve(import.meta.dirname, "../migrations");
const db = new PGlite();

await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth; create schema storage;
  grant usage on schema auth, storage, public to anon, authenticated, service_role;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant execute on function auth.uid() to anon, authenticated;
  create table storage.buckets (id text primary key, name text not null, public boolean default false,
    file_size_limit bigint, allowed_mime_types text[], owner uuid, created_at timestamptz default now());
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id),
    name text, owner_id text, created_at timestamptz default now());
  alter table storage.objects enable row level security;
  grant select, insert, update, delete on storage.objects to authenticated, service_role;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant execute on function storage.foldername(text) to authenticated;
  create publication supabase_realtime;
`);

const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
for (const f of files) {
  await db.exec(readFileSync(join(dir, f), "utf8"));
  console.log(`✔ applied ${f}`);
}
// idempotency of the realtime block
await db.exec(readFileSync(join(dir, files[0]), "utf8").split("-- ── realtime")[1].replace(/^[^\n]*\n/, ""));

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";
await db.exec(`insert into auth.users (id, email) values ('${A}', 'a@x.dev'), ('${B}', 'b@x.dev')`);

// service role (bridge) writes for owner A
await db.exec("set role service_role");
const s = (await db.query(`insert into public.sessions (owner_id, mode, bridge_host) values ($1, 'launch', 'box') returning id`, [A])).rows[0].id;
await db.query(`insert into public.events (session_id, owner_id, kind, level, data) values ($1, $2, 'console', 'warn', '{"text":"hi"}'), ($1, $2, 'action', null, '{"cmd":"click"}')`, [s, A]);
await db.query(`insert into public.artifacts (session_id, owner_id, kind, path, mime, bytes) values ($1, $2, 'screenshot', $3, 'image/png', 123)`, [s, A, `${A}/${s}/screenshots/1.png`]);
await db.query(`insert into storage.objects (bucket_id, name) values ('artifacts', $1), ('artifacts', $2)`, [`${A}/${s}/screenshots/1.png`, `${B}/x/har/1.json`]);
await db.exec("reset role");

const as = async (uid, sql, params = []) => {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec("reset role");
  }
};

assert.equal((await as(A, "select * from public.events")).rows.length, 2, "owner sees own events");
assert.equal((await as(B, "select * from public.events")).rows.length, 0, "other user sees nothing");
assert.equal((await as(B, "select * from public.sessions")).rows.length, 0);
assert.equal((await as(A, "select * from public.artifacts")).rows.length, 1);
assert.equal((await as(A, "select name from storage.objects")).rows.length, 1, "storage: owner sees only own folder");
assert.equal((await as(B, "select name from storage.objects")).rows[0].name, `${B}/x/har/1.json`);
await assert.rejects(as(B, `insert into public.events (session_id, owner_id, kind) values ($1, $2, 'log')`, [s, A]), /row-level security/);
await assert.rejects(as(B, `insert into storage.objects (bucket_id, name) values ('artifacts', $1)`, [`${A}/evil.png`]), /row-level security/);
const upd = await as(B, `update public.sessions set ended_at = now() where id = $1`, [s]);
assert.equal(upd.affectedRows ?? 0, 0, "other user can't update");
await as(A, `update public.sessions set ended_at = now() where id = $1`, [s]);
await assert.rejects(as(A, `update public.events set level = 'x'`), /permission denied/, "events are append-only for users");
await assert.rejects(
  (async () => {
    await db.exec("set role anon");
    try { await db.query("select * from public.events"); } finally { await db.exec("reset role"); }
  })(),
  /permission denied/,
  "anon has no table access",
);
const pub = await db.query(`select tablename from pg_publication_tables where pubname = 'supabase_realtime'`);
assert.deepEqual(pub.rows.map((r) => r.tablename), ["events"]);
const bucket = (await db.query(`select public, file_size_limit from storage.buckets where id = 'artifacts'`)).rows[0];
assert.equal(bucket.public, false);
console.log("✔ RLS: owner isolation, append-only events, anon locked out, storage folder policies");
console.log("✔ realtime publication includes public.events; artifacts bucket is private");
console.log("MIGRATIONS OK 🐼🩸");
