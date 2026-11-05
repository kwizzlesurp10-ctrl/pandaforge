export async function ui<T = any>(op: string, extra: Record<string, unknown> = {}): Promise<T> {
  const r = await chrome.runtime.sendMessage({ pfUi: op, ...extra });
  if (!r?.ok) throw new Error(r?.error ?? "no response from service worker");
  return r.result as T;
}
export const exec = <T = any>(cmd: string, args: Record<string, unknown> = {}) => ui<T>("exec", { cmd, args });

export interface UiStatus {
  bridge: "disconnected" | "connecting" | "connected";
  targetTabId?: number;
  attached: number[];
  recording: null | { mode: string; tabId: number; started: number; frames: number };
}
export interface UiLog {
  ts: number;
  level: "info" | "ok" | "warn" | "error" | "cmd";
  msg: string;
  data?: unknown;
}
