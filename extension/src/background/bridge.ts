/** WebSocket link to the PandaForge bridge (mode: extension). */
import { PROTOCOL_VERSION, type RequestMsg, type WireMsg } from "@pandaforge/core/protocol";
import { execute } from "./commands";
import { getSettings, log, onBridgeEvent, pushStatus, status } from "./state";

let ws: WebSocket | null = null;
let backoff = 1000;
let pingTimer: ReturnType<typeof setInterval> | undefined;
let manualClose = false;

onBridgeEvent((msg) => {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
});

export async function connect() {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
  const s = await getSettings();
  const url = new URL(s.bridgeUrl);
  if (s.token) url.searchParams.set("token", s.token);
  manualClose = false;
  status.bridge = "connecting";
  pushStatus();
  const sock = new WebSocket(url.toString());
  ws = sock;
  sock.onopen = () => {
    backoff = 1000;
    status.bridge = "connected";
    sock.send(JSON.stringify({ kind: "hello", role: "extension", version: PROTOCOL_VERSION, agent: `PandaForge/${chrome.runtime.getManifest().version}` }));
    // MV3: an active WebSocket with traffic every <30s keeps the service worker alive (Chrome 116+).
    pingTimer = setInterval(() => sock.readyState === WebSocket.OPEN && sock.send(JSON.stringify({ kind: "ping" })), 20000);
    log("ok", `🔌 bridge linked: ${s.bridgeUrl}`);
    pushStatus();
  };
  sock.onmessage = async (ev) => {
    let msg: WireMsg;
    try {
      msg = JSON.parse(String(ev.data));
    } catch {
      return;
    }
    if (msg.kind === "ping") return sock.send(JSON.stringify({ kind: "pong" }));
    if (msg.kind !== "request") return;
    const req = msg as RequestMsg;
    try {
      const result = await execute(req.cmd, req.args, req.tabId);
      sock.send(JSON.stringify({ kind: "response", id: req.id, ok: true, result }));
      log("ok", `✔ ${req.cmd}`);
    } catch (e: any) {
      sock.send(JSON.stringify({ kind: "response", id: req.id, ok: false, error: e?.message ?? String(e) }));
      log("error", `✖ ${req.cmd}: ${e?.message ?? e}`);
    }
  };
  sock.onclose = (ev) => {
    clearInterval(pingTimer);
    status.bridge = "disconnected";
    pushStatus();
    if (ws === sock) ws = null;
    if (ev.code === 4401) log("error", "bridge rejected token (4401) — set it in the side panel");
    if (!manualClose) {
      log("warn", `bridge closed (${ev.code}); retrying in ${Math.round(backoff / 1000)}s`);
      setTimeout(() => getSettings().then((st) => { if (st.autoConnect) void connect(); }), backoff);
      backoff = Math.min(backoff * 2, 30000);
    }
  };
  sock.onerror = () => {
    /* onclose handles it */
  };
}

export function disconnect() {
  manualClose = true;
  ws?.close();
}
