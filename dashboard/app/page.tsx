"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Rain from "./Rain";
import { playBoomBap } from "./boombap";
import { ArtifactsGallery, RealtimeFeed, UserBadge } from "./SupabasePanels";
import { supabaseEnabled } from "@/lib/supabase/env";

const COMMANDS: Record<string, object> = {
  navigate: { url: "https://example.com" },
  snapshot: { interactiveOnly: false },
  markdown: { mode: "article" },
  screenshot: { kind: "annotated" },
  click: { text: "More information" },
  type: { ref: "@e1", text: "hello panda", delayMs: 40 },
  scroll: { direction: "down", behavior: "smooth" },
  hover: { role: "link" },
  drag: { from: { selector: "#a" }, to: { selector: "#b" } },
  console_logs: { limit: 50 },
  network_log: { limit: 50 },
  har_export: {},
  record_start: { mode: "screencast" },
  record_stop: {},
  tabs: { action: "list" },
  batch: { steps: [{ cmd: "navigate", args: { url: "https://example.com" } }, { cmd: "snapshot", args: {} }, { cmd: "click", args: { text: "Learn more" } }, { cmd: "markdown", args: { mode: "page" } }] },
};

interface Ev { seq: number; ts: number; topic: string; data: any }

export default function Home() {
  const [booting, setBooting] = useState(true);
  const [health, setHealth] = useState<any>(null);
  const [key, setKey] = useState("");
  const [cmd, setCmd] = useState("snapshot");
  const [args, setArgs] = useState(JSON.stringify(COMMANDS.snapshot, null, 2));
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [events, setEvents] = useState<Ev[]>([]);
  const [feed, setFeed] = useState<"bridge" | "realtime">(supabaseEnabled ? "realtime" : "bridge");
  const since = useRef(0);
  const localSeq = useRef(1e12);
  // serverless bridge: each command gets a fresh browser, so remember the page and re-open it per command
  const [pageUrl, setPageUrl] = useState("");

  useEffect(() => {
    setKey(localStorage.getItem("pf-dash-key") ?? "");
    setPageUrl(localStorage.getItem("pf-page-url") ?? "");
    const t = setTimeout(() => setBooting(false), 1400);
    return () => clearTimeout(t);
  }, []);

  const headers = useCallback(() => ({ "content-type": "application/json", ...(key ? { "x-dashboard-key": key } : {}) }), [key]);

  useEffect(() => {
    const tick = async () => {
      try {
        setHealth(await (await fetch("/api/health", { headers: headers() })).json());
        const r = await fetch(`/api/events?since=${since.current}`, { headers: headers() });
        const j = await r.json();
        if (j.ok && !j.serverless && j.events?.length) {
          since.current = j.events[j.events.length - 1].seq;
          setEvents((e) => [...e, ...j.events].slice(-400));
        }
      } catch {
        /* offline */
      }
    };
    tick();
    const t = setInterval(tick, 2500);
    return () => clearInterval(t);
  }, [headers]);

  const run = async () => {
    setBusy(true);
    try {
      const parsed = args.trim() ? JSON.parse(args) : {};
      const serverless = health?.bridge?.mode === "serverless";
      const url = serverless && cmd !== "navigate" && cmd !== "batch" && pageUrl ? pageUrl : undefined;
      const r = await fetch("/api/command", { method: "POST", headers: headers(), body: JSON.stringify({ cmd, args: parsed, url }) });
      const j = await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status} (bridge returned no JSON)` }));
      setResult({ cmd, ...j });
      if (typeof j.pageUrl === "string" && j.pageUrl.startsWith("http")) {
        setPageUrl(j.pageUrl);
        localStorage.setItem("pf-page-url", j.pageUrl);
      }
      if (Array.isArray(j.events) && j.events.length) {
        // serverless bridge returns the request's console/network/log events inline
        const evs = j.events.map((e: Ev) => ({ ...e, seq: ++localSeq.current }));
        setEvents((e) => [...e, ...evs].slice(-400));
      }
      if (j.ok) playBoomBap();
    } catch (e) {
      setResult({ cmd, ok: false, error: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  };

  if (booting)
    return (
      <main className="boot">
        <div className="panda">🐼</div>
        <h1 className="glitch" data-text="PANDAFORGE">PANDAFORGE</h1>
        <p className="bars">grills on · refs healin&apos; · boom-bap loadin&apos;…</p>
        <div className="eq">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ animationDelay: `${i * 0.07}s` }} />)}</div>
      </main>
    );

  const bridge = health?.bridge;
  const serverless = bridge?.mode === "serverless";
  const r = result?.cmd === "batch" ? [...(result?.result?.steps ?? [])].reverse().find((s: any) => s.ok && s.result?.base64)?.result ?? result?.result : result?.result;
  return (
    <main className="wrap">
      <Rain />
      <svg className="splatter" viewBox="0 0 200 200" aria-hidden>
        <path d="M100 40c18 0 22 22 40 18s30 10 22 28-2 30-20 34-14 30-38 28-22-22-40-24-30-16-22-34 0-28 18-34 22-16 40-16z" />
        <circle cx="170" cy="40" r="7" /><circle cx="30" cy="150" r="5" /><rect x="96" y="150" width="6" height="40" rx="3" />
      </svg>
      <header>
        <h1 className="glitch" data-text="PANDAFORGE // CONTROL ROOM">PANDAFORGE // CONTROL ROOM</h1>
        <div className="pills">
          <span className={`pill ${bridge?.ok ? "on" : "off"}`}>bridge: {bridge?.ok ? (serverless ? "serverless · vercel" : `${bridge.mode} · up ${bridge.uptimeSec}s`) : health?.bridgeError ? "unreachable" : "…"}</span>
          {bridge?.driver && !serverless && <span className="pill">driver: {bridge.driver.connected ? "connected" : "waiting"}</span>}
          {bridge && !serverless && <span className="pill">ws clients: {bridge.clients} · mcp: {bridge.mcpSessions}</span>}
          {serverless && <span className="pill dim" title="Each command launches a fresh browser. Use batch for multi-step flows.">per-request browser · no WS</span>}
          {serverless && pageUrl && (
            <span className="pill" title="Re-opened before each command (stateless bridge)">
              page: {pageUrl.slice(0, 48)}{" "}
              <button className="gbtn" data-text="x" onClick={() => { setPageUrl(""); localStorage.removeItem("pf-page-url"); }}>x</button>
            </span>
          )}
          <span className="pill dim">{health?.bridgeUrl}</span>
          {supabaseEnabled && <span className="pill on">supabase</span>}
        </div>
        {supabaseEnabled && <UserBadge />}
      </header>

      <section className="cols">
        <div className="panel">
          <h2>command</h2>
          <div className="cmds">
            {Object.keys(COMMANDS).map((c) => (
              <button key={c} className={`gbtn ${c === cmd ? "sel" : ""}`} data-text={c} onClick={() => { setCmd(c); setArgs(JSON.stringify(COMMANDS[c], null, 2)); }}>{c}</button>
            ))}
          </div>
          <textarea value={args} onChange={(e) => setArgs(e.target.value)} spellCheck={false} rows={8} />
          <div className="row">
            <button className="gbtn big" data-text={busy ? "SUMMONING…" : `RUN ${cmd}`} onClick={run} disabled={busy}>{busy ? "SUMMONING…" : `RUN ${cmd}`}</button>
            {health?.accessKeyRequired && (
              <input className="key" type="password" placeholder="dashboard access key" value={key} onChange={(e) => { setKey(e.target.value); localStorage.setItem("pf-dash-key", e.target.value); }} />
            )}
          </div>
          <div className="result">
            {!result && <em>Drop a command. The panda is listening.</em>}
            {result && !result.ok && <div className="err">✖ {result.error}</div>}
            {result?.ok && r?.base64 && String(r.mime).startsWith("image/") && <img src={`data:${r.mime};base64,${r.base64}`} alt="screenshot" />}
            {result?.ok && !(r?.base64 && String(r.mime).startsWith("image/")) && <pre>{typeof r?.text === "string" ? r.text : typeof r?.markdown === "string" ? r.markdown : JSON.stringify(r, null, 2)}</pre>}
          </div>
        </div>
        <div className="panel">
          <h2>
            live feed{" "}
            {supabaseEnabled && (
              <span className="tabs">
                <button className={`gbtn ${feed === "realtime" ? "sel" : ""}`} data-text="realtime" onClick={() => setFeed("realtime")}>realtime</button>
                <button className={`gbtn ${feed === "bridge" ? "sel" : ""}`} data-text="bridge" onClick={() => setFeed("bridge")}>bridge</button>
              </span>
            )}
          </h2>
          {feed === "realtime" && supabaseEnabled ? <RealtimeFeed /> : (
          <div className="feed">
            {events.slice().reverse().map((e) => (
              <div key={e.seq} className={`ev ${e.topic} ${e.data?.level ?? ""}`}>
                <time>{new Date(e.ts).toLocaleTimeString()}</time> <b>{e.topic}</b>{" "}
                {e.topic === "network" ? `${e.data.status ?? "ERR"} ${e.data.method} ${e.data.url}` : e.topic === "console" ? `${e.data.level}: ${e.data.text}` : e.data?.msg ?? JSON.stringify(e.data).slice(0, 200)}
              </div>
            ))}
            {!events.length && <em>{serverless ? "Serverless bridge: no live stream. Console, network and log events from each command show up here when it finishes." : "no events yet. Run a command or connect an agent."}</em>}
          </div>
          )}
        </div>
      </section>
      {supabaseEnabled && (
        <section className="panel gallery-panel">
          <h2>artifacts</h2>
          <ArtifactsGallery />
        </section>
      )}
      <footer>{serverless ? "Serverless bridge on Vercel: a fresh Chromium per command (the last page is re-opened for you). Use batch for click → snapshot flows. Live WebSocket feeds need the Docker bridge." : "This dashboard proxies to a long-running bridge (Docker / Render / Fly / HF Spaces) with a live WebSocket feed."}</footer>
    </main>
  );
}
