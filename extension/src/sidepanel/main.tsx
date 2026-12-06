import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { ui } from "../ui/api";
import { GlitchButton, LoadingScreen, LogStream, Shell, StatusPills, useBackground, useRunner } from "../ui/components";
import { ResultView } from "../ui/ResultView";

interface Settings {
  bridgeUrl: string;
  token: string;
  autoConnect: boolean;
  autoAttachDebugger: boolean;
  followNewTabs: boolean;
  showAgentFeedback: boolean;
}

function SettingsForm() {
  const [s, setS] = useState<Settings | null>(null);
  useEffect(() => void ui<Settings>("settings:get").then(setS), []);
  if (!s) return null;
  const save = (patch: Partial<Settings>) => ui<Settings>("settings:set", { patch }).then(setS);
  return (
    <details className="settings">
      <summary>⚙ bridge settings</summary>
      <label>Bridge URL<input defaultValue={s.bridgeUrl} onBlur={(e) => save({ bridgeUrl: e.target.value })} /></label>
      <label>Token (PANDAFORGE_TOKEN)<input type="password" defaultValue={s.token} onBlur={(e) => save({ token: e.target.value })} /></label>
      <label className="chk"><input type="checkbox" checked={s.autoConnect} onChange={(e) => save({ autoConnect: e.target.checked })} /> auto-connect</label>
      <label className="chk"><input type="checkbox" checked={s.autoAttachDebugger} onChange={(e) => save({ autoAttachDebugger: e.target.checked })} /> auto-attach CDP (shows debugging banner)</label>
      <label className="chk"><input type="checkbox" checked={s.followNewTabs} onChange={(e) => save({ followNewTabs: e.target.checked })} /> follow new tabs</label>
      <label className="chk"><input type="checkbox" checked={s.showAgentFeedback !== false} onChange={(e) => save({ showAgentFeedback: e.target.checked })} /> agent activity overlay (panda pulse + click glow)</label>
      <div className="row">
        <GlitchButton label="CONNECT" tone="cyan" onClick={() => ui("connect")} />
        <GlitchButton label="DISCONNECT" tone="blood" onClick={() => ui("disconnect")} />
      </div>
    </details>
  );
}

function Panel() {
  const [loading, setLoading] = useState(true);
  const { status, logs } = useBackground();
  const { last, run } = useRunner();
  const [target, setTarget] = useState("");
  const [text, setText] = useState("");
  const parseTarget = () => {
    const t = target.trim();
    if (/^@?e\d+$/.test(t)) return { ref: t.startsWith("@") ? t : `@${t}` };
    if (/^(role:)/.test(t)) {
      const [, role, name] = /^role:(\w+)(?:\s+(.*))?$/.exec(t) ?? [];
      return { role, name };
    }
    if (/^[#.\[]|^[a-z]+[#.\[ >]/i.test(t)) return { selector: t };
    return { text: t };
  };
  if (loading) return <LoadingScreen onDone={() => setLoading(false)} />;
  return (
    <Shell>
      <header className="hdr">
        <h1 className="glitch-title" data-text="PANDAFORGE // SIDE PANEL">PANDAFORGE // SIDE PANEL</h1>
        <StatusPills status={status} />
      </header>
      <SettingsForm />
      <section className="grid">
        <GlitchButton label="SNAPSHOT" onClick={() => run("snapshot", {})} />
        <GlitchButton label="INTERACTIVE" tone="purple" onClick={() => run("snapshot", { interactiveOnly: true })} />
        <GlitchButton label="MARKDOWN" tone="cyan" onClick={() => run("markdown", {})} />
        <GlitchButton label="ANNOTATE" onClick={() => run("screenshot", { kind: "annotated" })} />
        <GlitchButton label="FULL PAGE" tone="cyan" onClick={() => run("screenshot", { kind: "fullPage" })} />
        <GlitchButton label="CONSOLE" tone="purple" onClick={() => run("console_logs", { limit: 100 })} />
        <GlitchButton label="NETWORK" tone="cyan" onClick={() => run("network_log", { limit: 100 })} />
        <GlitchButton label="HAR" tone="purple" onClick={() => run("har_export", {})} />
        <GlitchButton label="ATTACH CDP" tone="blood" onClick={() => run("attach")} />
        <GlitchButton label="DETACH CDP" tone="blood" onClick={() => run("detach")} />
        {status?.recording ? (
          <GlitchButton label="■ STOP" tone="blood" onClick={() => run("record_stop", { download: true })} />
        ) : (
          <>
            <GlitchButton label="● REC WEBM" tone="blood" onClick={() => run("record_start", { mode: "video" })} />
            <GlitchButton label="● SCREENCAST" tone="purple" onClick={() => run("record_start", { mode: "screencast" })} />
          </>
        )}
      </section>
      <section className="act">
        <input placeholder="target: @e3 · #css · role:button Sign in · visible text" value={target} onChange={(e) => setTarget(e.target.value)} />
        <input placeholder="text to type" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="row">
          <GlitchButton label="CLICK" onClick={() => run("click", parseTarget())} />
          <GlitchButton label="TRUSTED CLICK" tone="purple" title="CDP Input.dispatchMouseEvent" onClick={() => run("click", { ...parseTarget(), trusted: true })} />
          <GlitchButton label="TYPE" tone="cyan" onClick={() => run("type", { ...parseTarget(), text, delayMs: 40 })} />
          <GlitchButton label="HOVER" tone="purple" onClick={() => run("hover", parseTarget())} />
          <GlitchButton label="SCROLL ↓" tone="cyan" onClick={() => run("scroll", { direction: "down", behavior: "smooth" })} />
          <GlitchButton label="SCROLL ↑" tone="cyan" onClick={() => run("scroll", { direction: "up", behavior: "smooth" })} />
        </div>
      </section>
      <ResultView last={last} />
      <h2 className="sub">live feed</h2>
      <LogStream logs={logs} />
    </Shell>
  );
}

createRoot(document.getElementById("root")!).render(<Panel />);
