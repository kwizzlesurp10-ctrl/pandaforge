import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ui } from "../ui/api";
import { GlitchButton, LoadingScreen, Shell, StatusPills, useBackground, useRunner } from "../ui/components";
import { ResultView } from "../ui/ResultView";

function Popup() {
  const [loading, setLoading] = useState(true);
  const { status } = useBackground();
  const { last, run } = useRunner();
  if (loading) return <LoadingScreen onDone={() => setLoading(false)} />;
  return (
    <Shell>
      <header className="hdr">
        <h1 className="glitch-title" data-text="PANDAFORGE">PANDAFORGE</h1>
        <StatusPills status={status} />
      </header>
      <div className="grid">
        <GlitchButton label="SNAPSHOT" onClick={() => run("snapshot", { interactiveOnly: false })} />
        <GlitchButton label="MARKDOWN" tone="cyan" onClick={() => run("markdown", {})} />
        <GlitchButton label="SHOT" tone="purple" onClick={() => run("screenshot", { kind: "viewport" })} />
        <GlitchButton label="ANNOTATE" tone="pink" onClick={() => run("screenshot", { kind: "annotated" })} />
        <GlitchButton label="FULL PAGE" tone="cyan" title="Attaches chrome.debugger (banner appears)" onClick={() => run("screenshot", { kind: "fullPage" })} />
        {status?.recording ? (
          <GlitchButton label="■ STOP REC" tone="blood" onClick={() => run("record_stop", { download: true })} />
        ) : (
          <GlitchButton label="● REC" tone="blood" title="tabCapture → WebM (this click is the user gesture Chrome needs)" onClick={() => run("record_start", { mode: "video" })} />
        )}
      </div>
      <div className="row">
        <GlitchButton label="OPEN SIDE PANEL" tone="purple" onClick={async () => { await ui("openPanel"); window.close(); }} />
      </div>
      <ResultView last={last} />
    </Shell>
  );
}

createRoot(document.getElementById("root")!).render(<Popup />);
