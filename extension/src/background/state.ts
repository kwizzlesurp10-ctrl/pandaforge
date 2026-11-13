import type { ConsoleEntry, NetworkEntry } from "@pandaforge/core/protocol";

export interface Settings {
  bridgeUrl: string;
  token: string;
  autoConnect: boolean;
  /** Attach chrome.debugger automatically for CDP-grade console/network capture. Shows Chrome's debugging banner. */
  autoAttachDebugger: boolean;
  /** Follow tabs opened by the target tab (popups, target=_blank). */
  followNewTabs: boolean;
  /** Show in-page panda pulse + neon click glow while the agent drives a tab. */
  showAgentFeedback: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  bridgeUrl: "ws://localhost:8787/ext",
  token: "",
  autoConnect: true,
  autoAttachDebugger: false,
  followNewTabs: true,
  showAgentFeedback: true,
};

export async function getSettings(): Promise<Settings> {
  const s = await chrome.storage.local.get("settings");
  return { ...DEFAULT_SETTINGS, ...(s.settings ?? {}) };
}
export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = { ...(await getSettings()), ...patch };
  await chrome.storage.local.set({ settings: next });
  return next;
}

export interface LogEntry {
  ts: number;
  level: "info" | "ok" | "warn" | "error" | "cmd";
  msg: string;
  data?: unknown;
}

const MAX = 1000;
export const uiLog: LogEntry[] = [];
export const consoleBuf = new Map<number, ConsoleEntry[]>();
export const networkBuf = new Map<number, Map<string, NetworkEntry>>();

type Listener = (msg: unknown) => void;
const uiPorts = new Set<chrome.runtime.Port>();
const bridgeListeners = new Set<Listener>();

export function onBridgeEvent(l: Listener) {
  bridgeListeners.add(l);
  return () => bridgeListeners.delete(l);
}
export function emitBridge(topic: string, data: unknown) {
  bridgeListeners.forEach((l) => l({ kind: "event", topic, data }));
}

export function addUiPort(p: chrome.runtime.Port) {
  uiPorts.add(p);
  p.onDisconnect.addListener(() => uiPorts.delete(p));
  p.postMessage({ type: "backlog", entries: uiLog.slice(-200) });
}
export function broadcastUi(msg: unknown) {
  uiPorts.forEach((p) => {
    try {
      p.postMessage(msg);
    } catch {
      uiPorts.delete(p);
    }
  });
}

export function log(level: LogEntry["level"], msg: string, data?: unknown) {
  const e: LogEntry = { ts: Date.now(), level, msg, data };
  uiLog.push(e);
  if (uiLog.length > MAX) uiLog.splice(0, uiLog.length - MAX);
  broadcastUi({ type: "log", entry: e });
  emitBridge("log", e);
}

export function pushConsole(tabId: number, e: ConsoleEntry) {
  const arr = consoleBuf.get(tabId) ?? [];
  arr.push(e);
  if (arr.length > MAX) arr.splice(0, arr.length - MAX);
  consoleBuf.set(tabId, arr);
  emitBridge("console", { tabId, ...e });
  broadcastUi({ type: "console", tabId, entry: e });
}

export function upsertNetwork(tabId: number, id: string, patch: Partial<NetworkEntry>) {
  const m = networkBuf.get(tabId) ?? new Map<string, NetworkEntry>();
  const cur = m.get(id) ?? ({ id, ts: Date.now(), method: "GET", url: "", source: "cdp" } as NetworkEntry);
  const next = { ...cur, ...patch };
  m.set(id, next);
  if (m.size > MAX) m.delete(m.keys().next().value!);
  networkBuf.set(tabId, m);
  return next;
}

export const status = {
  bridge: "disconnected" as "disconnected" | "connecting" | "connected",
  targetTabId: undefined as number | undefined,
  attached: new Set<number>(),
  recording: null as null | { mode: "video" | "screencast"; tabId: number; started: number; frames: number },
};

export function statusSnapshot() {
  return {
    bridge: status.bridge,
    targetTabId: status.targetTabId,
    attached: [...status.attached],
    recording: status.recording,
  };
}
export function pushStatus() {
  const s = statusSnapshot();
  broadcastUi({ type: "status", status: s });
  emitBridge("status", s);
}
