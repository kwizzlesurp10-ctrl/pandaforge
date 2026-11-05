"use client";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ARTIFACTS_BUCKET } from "@/lib/supabase/env";

interface EventRow { id: number; session_id: string; kind: string; level: string | null; data: any; created_at: string }
interface ArtifactRow { id: string; session_id: string; kind: string; bucket: string; path: string; mime: string | null; bytes: number | null; meta: any; created_at: string }

export function UserBadge() {
  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => {
    createClient()?.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);
  if (!email) return null;
  return (
    <form action="/auth/signout" method="post" className="user">
      <span className="pill on">{email}</span>
      <button className="gbtn" data-text="SIGN OUT">SIGN OUT</button>
    </form>
  );
}

function describe(e: EventRow) {
  const d = e.data ?? {};
  if (e.kind === "network") return `${d.status ?? "ERR"} ${d.method} ${d.url}`;
  if (e.kind === "console") return `${d.level}: ${d.text}`;
  if (e.kind === "action") return `${d.ok ? "✔" : "✖"} ${d.cmd} ${d.error ?? ""} (${d.ms}ms)`;
  return d.msg ?? JSON.stringify(d).slice(0, 200);
}

/** Live event feed: initial page from public.events, then Realtime INSERTs (RLS-filtered to the signed-in owner). */
export function RealtimeFeed() {
  const [events, setEvents] = useState<EventRow[]>([]);
  const [status, setStatus] = useState("connecting");
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    let alive = true;
    supabase
      .from("events")
      .select("id, session_id, kind, level, data, created_at")
      .order("id", { ascending: false })
      .limit(150)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) setStatus(`error: ${error.message}`);
        else setEvents((cur) => dedupe([...cur, ...((data as EventRow[]) ?? [])]));
      });
    const channel = supabase
      .channel("pandaforge-events")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "events" }, (payload) => {
        setEvents((cur) => dedupe([payload.new as EventRow, ...cur]).slice(0, 500));
      })
      .subscribe((s) => setStatus(s.toLowerCase()));
    return () => {
      alive = false;
      supabase.removeChannel(channel);
    };
  }, []);
  return (
    <div className="feed">
      <div className="pill dim">realtime: {status}</div>
      {events.map((e) => (
        <div key={e.id} className={`ev ${e.kind} ${e.level ?? ""}`}>
          <time>{new Date(e.created_at).toLocaleTimeString()}</time> <b>{e.kind}</b> {describe(e)}
        </div>
      ))}
      {!events.length && <em>no events yet. Start the bridge with the Supabase sink enabled.</em>}
    </div>
  );
}

function dedupe(rows: EventRow[]) {
  const seen = new Set<number>();
  return rows.filter((r) => !seen.has(r.id) && (seen.add(r.id), true)).sort((a, b) => b.id - a.id);
}

/** Artifacts gallery: metadata from public.artifacts, files via short-lived signed URLs from the private bucket. */
export function ArtifactsGallery() {
  const [items, setItems] = useState<(ArtifactRow & { url?: string })[]>([]);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    const supabase = createClient();
    if (!supabase) return;
    const { data, error } = await supabase.from("artifacts").select("*").order("created_at", { ascending: false }).limit(24);
    if (error) return setError(error.message);
    const rows = (data as ArtifactRow[]) ?? [];
    if (!rows.length) return setItems([]);
    const signed = await supabase.storage.from(ARTIFACTS_BUCKET).createSignedUrls(rows.map((r) => r.path), 3600);
    if (signed.error) return setError(signed.error.message);
    const byPath = new Map(signed.data.map((s) => [s.path, s.signedUrl]));
    setError(null);
    setItems(rows.map((r) => ({ ...r, url: byPath.get(r.path) ?? undefined })));
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 20000);
    return () => clearInterval(t);
  }, [load]);
  return (
    <div>
      <div className="row">
        <button className="gbtn" data-text="REFRESH" onClick={load}>REFRESH</button>
        {error && <span className="err">✖ {error}</span>}
      </div>
      <div className="gallery">
        {items.map((a) => (
          <figure key={a.id} className={`art ${a.kind}`}>
            {a.url && a.kind === "screenshot" && <img src={a.url} alt={a.path} loading="lazy" />}
            {a.url && a.kind === "video" && <video src={a.url} controls preload="metadata" />}
            {a.kind === "har" && <div className="har">HAR · {a.meta?.entries ?? "?"} entries</div>}
            <figcaption>
              <b>{a.kind}</b> {new Date(a.created_at).toLocaleString()} · {a.bytes ? `${Math.round(a.bytes / 1024)} KiB` : ""}{" "}
              {a.url && <a href={a.url} target="_blank" rel="noreferrer">open</a>}
            </figcaption>
          </figure>
        ))}
        {!items.length && !error && <em>no artifacts yet. Screenshots, HAR exports and recordings show up here.</em>}
      </div>
    </div>
  );
}
