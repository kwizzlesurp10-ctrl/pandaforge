/** chrome.debugger (CDP) plumbing: attach, send, and turn events into console/network buffers. */
import { log, pushConsole, pushStatus, status, upsertNetwork, emitBridge } from "./state";

const PROTOCOL = "1.3";
const frameHandlers = new Set<(tabId: number, frame: { data: string; metadata: any; sessionId: number }) => void>();

export function onScreencastFrame(h: (tabId: number, f: { data: string; metadata: any; sessionId: number }) => void) {
  frameHandlers.add(h);
  return () => frameHandlers.delete(h);
}

export async function attach(tabId: number): Promise<void> {
  if (status.attached.has(tabId)) return;
  await chrome.debugger.attach({ tabId }, PROTOCOL);
  status.attached.add(tabId);
  await Promise.all([
    send(tabId, "Runtime.enable"),
    send(tabId, "Network.enable", { maxPostDataSize: 65536 }),
    send(tabId, "Page.enable"),
    send(tabId, "Log.enable"),
  ]);
  log("ok", `🩸 CDP attached to tab ${tabId} (Chrome shows a debugging banner — that's expected)`);
  pushStatus();
}

export async function detach(tabId: number) {
  if (!status.attached.has(tabId)) return;
  try {
    await chrome.debugger.detach({ tabId });
  } catch {
    /* already gone */
  }
  status.attached.delete(tabId);
  pushStatus();
}

export function send<T = any>(tabId: number, method: string, params?: object): Promise<T> {
  return chrome.debugger.sendCommand({ tabId }, method, params) as Promise<T>;
}

export async function withCdp<T>(tabId: number, fn: () => Promise<T>): Promise<T> {
  await attach(tabId);
  return fn();
}

const headersObj = (h: Record<string, unknown> = {}) =>
  Object.fromEntries(Object.entries(h).map(([k, v]) => [k.toLowerCase(), String(v)]));

export function installCdpListeners() {
  chrome.debugger.onDetach.addListener((src, reason) => {
    if (src.tabId !== undefined) {
      status.attached.delete(src.tabId);
      log("warn", `CDP detached from tab ${src.tabId}: ${reason}`);
      pushStatus();
    }
  });

  chrome.debugger.onEvent.addListener((src, method, params: any) => {
    const tabId = src.tabId;
    if (tabId === undefined) return;
    switch (method) {
      case "Runtime.consoleAPICalled": {
        const text = (params.args ?? [])
          .map((a: any) => (a.value !== undefined ? (typeof a.value === "string" ? a.value : JSON.stringify(a.value)) : a.description ?? a.type))
          .join(" ");
        const lvl = params.type === "warning" ? "warn" : ["log", "info", "warn", "error", "debug"].includes(params.type) ? params.type : "log";
        pushConsole(tabId, { ts: Date.now(), level: lvl, text, url: params.stackTrace?.callFrames?.[0]?.url, source: "cdp" });
        break;
      }
      case "Runtime.exceptionThrown": {
        const d = params.exceptionDetails;
        pushConsole(tabId, { ts: Date.now(), level: "exception", text: d?.exception?.description ?? d?.text ?? "exception", url: d?.url, source: "cdp" });
        break;
      }
      case "Log.entryAdded": {
        const e = params.entry;
        const lvl = e.level === "warning" ? "warn" : e.level === "verbose" ? "debug" : e.level;
        pushConsole(tabId, { ts: Date.now(), level: lvl, text: `[${e.source}] ${e.text}`, url: e.url, source: "cdp" });
        break;
      }
      case "Network.requestWillBeSent": {
        upsertNetwork(tabId, params.requestId, {
          ts: Math.round(params.wallTime * 1000),
          method: params.request.method,
          url: params.request.url,
          type: params.type,
          requestHeaders: headersObj(params.request.headers),
          requestBody: params.request.postData,
          source: "cdp",
          ...({ _mono: params.timestamp } as any),
        });
        break;
      }
      case "Network.responseReceived": {
        const r = params.response;
        upsertNetwork(tabId, params.requestId, {
          status: r.status,
          statusText: r.statusText,
          responseHeaders: headersObj(r.headers),
          mimeType: r.mimeType,
          type: params.type,
        });
        break;
      }
      case "Network.loadingFinished":
      case "Network.loadingFailed": {
        const cur = upsertNetwork(tabId, params.requestId, {
          encodedDataLength: params.encodedDataLength,
          failed: method === "Network.loadingFailed" ? params.errorText : undefined,
        }) as any;
        if (cur._mono) cur.durationMs = Math.round((params.timestamp - cur._mono) * 1000);
        emitBridge("network", { tabId, ...cur });
        break;
      }
      case "Page.screencastFrame": {
        send(tabId, "Page.screencastFrameAck", { sessionId: params.sessionId }).catch(() => {});
        frameHandlers.forEach((h) => h(tabId, params));
        break;
      }
    }
  });
}
