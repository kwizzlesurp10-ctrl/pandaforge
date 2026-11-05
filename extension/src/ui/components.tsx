import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { exec, type UiLog, type UiStatus } from "./api";
import { playBoomBap, playScratch } from "./boombap";

export function Rain({ drops = 70 }: { drops?: number }) {
  const items = useMemo(
    () =>
      Array.from({ length: drops }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 2,
        dur: 0.5 + Math.random() * 0.7,
        glyph: "竹01パンダ<>{}/".charAt(Math.floor(Math.random() * 13)),
        hue: i % 3,
      })),
    [drops],
  );
  return (
    <div className="rain" aria-hidden>
      {items.map((d, i) => (
        <span key={i} className={`drop h${d.hue}`} style={{ left: `${d.left}%`, animationDelay: `${d.delay}s`, animationDuration: `${d.dur}s` }}>
          {i % 5 === 0 ? d.glyph : ""}
        </span>
      ))}
    </div>
  );
}

export function Splatter() {
  return (
    <svg className="splatter" viewBox="0 0 200 200" aria-hidden>
      <path d="M100 40c18 0 22 22 40 18s30 10 22 28-2 30-20 34-14 30-38 28-22-22-40-24-30-16-22-34 0-28 18-34 22-16 40-16z" />
      <circle cx="170" cy="40" r="7" />
      <circle cx="30" cy="150" r="5" />
      <circle cx="160" cy="165" r="4" />
      <rect x="96" y="150" width="6" height="40" rx="3" />
    </svg>
  );
}

export function GlitchButton(props: { label: string; onClick: () => Promise<unknown> | void; tone?: "pink" | "cyan" | "purple" | "blood"; disabled?: boolean; title?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      className={`glitch ${props.tone ?? "pink"} ${busy ? "busy" : ""}`}
      data-text={props.label}
      title={props.title}
      disabled={props.disabled || busy}
      onClick={async () => {
        setBusy(true);
        try {
          await props.onClick();
        } finally {
          setBusy(false);
        }
      }}
    >
      {props.label}
    </button>
  );
}

const BARS = [
  "Stitchin' the DOM back together…",
  "Grills on. Refs healin'.",
  "Boom-bap loadin' from the neon grave…",
  "Panda necromancer warmin' up the CDP…",
  "Rain on the wire. Bamboo in the code.",
];

export function LoadingScreen({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setPct((p) => Math.min(100, p + 7 + Math.random() * 12)), 90);
    const b = setInterval(() => setI((x) => (x + 1) % BARS.length), 450);
    return () => (clearInterval(t), clearInterval(b));
  }, []);
  useEffect(() => {
    if (pct >= 100) {
      const t = setTimeout(onDone, 250);
      return () => clearTimeout(t);
    }
  }, [pct, onDone]);
  return (
    <div className="loading">
      <div className="panda-mark">🐼</div>
      <h1 className="glitch-title" data-text="PANDAFORGE">PANDAFORGE</h1>
      <div className="bars">{BARS[i]}</div>
      <div className="meter">
        <div style={{ width: `${pct}%` }} />
      </div>
      <div className="eq">{Array.from({ length: 12 }, (_, k) => <i key={k} style={{ animationDelay: `${k * 0.07}s` }} />)}</div>
    </div>
  );
}

export function StatusPills({ status }: { status: UiStatus | null }) {
  if (!status) return null;
  return (
    <div className="pills">
      <span className={`pill ${status.bridge}`}>bridge: {status.bridge}</span>
      <span className={`pill ${status.attached.length ? "connected" : ""}`}>cdp: {status.attached.length ? status.attached.join(",") : "off"}</span>
      {status.recording && <span className="pill rec">● REC {status.recording.mode}</span>}
    </div>
  );
}

export function LogStream({ logs, max = 400 }: { logs: UiLog[]; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, [logs]);
  return (
    <div className="logs" ref={ref}>
      {logs.slice(-max).map((l, i) => (
        <div key={i} className={`log ${l.level}`}>
          <time>{new Date(l.ts).toLocaleTimeString()}</time> <span>{l.msg}</span>
        </div>
      ))}
    </div>
  );
}

export function useBackground() {
  const [status, setStatus] = useState<UiStatus | null>(null);
  const [logs, setLogs] = useState<UiLog[]>([]);
  useEffect(() => {
    const port = chrome.runtime.connect({ name: "pf-ui" });
    port.onMessage.addListener((m: any) => {
      if (m.type === "status") setStatus(m.status);
      else if (m.type === "backlog") setLogs(m.entries);
      else if (m.type === "log") setLogs((l) => [...l.slice(-999), m.entry]);
      else if (m.type === "console")
        setLogs((l) => [...l.slice(-999), { ts: m.entry.ts, level: m.entry.level === "error" || m.entry.level === "exception" ? "error" : "info", msg: `console.${m.entry.level}: ${m.entry.text}` }]);
    });
    return () => port.disconnect();
  }, []);
  return { status, logs };
}

/** Run a command with boom-bap on success and a scratch on failure. */
export function useRunner() {
  const [last, setLast] = useState<{ cmd: string; result?: unknown; error?: string } | null>(null);
  const run = async (cmd: string, args: Record<string, unknown> = {}) => {
    try {
      const result = await exec(cmd, args);
      setLast({ cmd, result });
      playBoomBap();
      return result;
    } catch (e: any) {
      setLast({ cmd, error: e.message });
      playScratch();
    }
  };
  return { last, run };
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="shell">
      <Rain />
      <Splatter />
      <div className="content">{children}</div>
    </div>
  );
}
