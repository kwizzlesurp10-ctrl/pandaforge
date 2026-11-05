/**
 * Page-world hooks (run in the MAIN world) for extension-only mode, where
 * chrome.debugger isn't attached. Patches console.* / fetch / XHR and posts
 * events to the isolated content script via window.postMessage.
 */
import type { ConsoleEntry, NetworkEntry } from "./protocol";

export const PAGEHOOK_CHANNEL = "__pandaforge_hook__";

export function installPageHooks(win: Window & typeof globalThis = window as any) {
  const w = win as any;
  if (w.__pandaforgeHooked) return;
  w.__pandaforgeHooked = true;
  // Token bucket: protects against feedback loops (e.g. a page that console.logs every message event).
  let budget = 200;
  setInterval(() => (budget = 200), 1000);
  const post = (kind: "console" | "network", data: ConsoleEntry | NetworkEntry) => {
    if (--budget < 0) return;
    try {
      win.postMessage({ channel: PAGEHOOK_CHANNEL, kind, data }, "*");
    } catch {
      /* non-cloneable */
    }
  };
  const fmt = (args: unknown[]) =>
    args
      .map((a) => {
        if (typeof a === "string") return a;
        if (a instanceof Error) return `${a.name}: ${a.message}\n${a.stack ?? ""}`;
        try {
          return JSON.stringify(a);
        } catch {
          return String(a);
        }
      })
      .join(" ")
      .slice(0, 5000);

  for (const level of ["log", "info", "warn", "error", "debug"] as const) {
    const orig = win.console[level].bind(win.console);
    win.console[level] = (...args: unknown[]) => {
      post("console", { ts: Date.now(), level, text: fmt(args), url: win.location.href, source: "page-hook" });
      orig(...args);
    };
  }
  win.addEventListener("error", (e) =>
    post("console", { ts: Date.now(), level: "exception", text: `${e.message} @ ${e.filename}:${e.lineno}`, url: win.location.href, source: "page-hook" }),
  );
  win.addEventListener("unhandledrejection", (e) =>
    post("console", { ts: Date.now(), level: "exception", text: `Unhandled rejection: ${fmt([e.reason])}`, url: win.location.href, source: "page-hook" }),
  );

  let seq = 0;
  const origFetch = win.fetch?.bind(win);
  if (origFetch) {
    win.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const id = `hook-f${++seq}`;
      const started = Date.now();
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
      const requestBody = typeof init?.body === "string" ? init.body.slice(0, 10000) : undefined;
      try {
        const res = await origFetch(input as RequestInfo, init);
        const headers: Record<string, string> = {};
        res.headers.forEach((v, k) => (headers[k] = v));
        post("network", {
          id, ts: started, method, url: res.url || url, type: "Fetch", status: res.status, statusText: res.statusText,
          responseHeaders: headers, requestBody, mimeType: headers["content-type"], durationMs: Date.now() - started, source: "page-hook",
        });
        return res;
      } catch (err) {
        post("network", { id, ts: started, method, url, type: "Fetch", failed: String(err), durationMs: Date.now() - started, source: "page-hook" });
        throw err;
      }
    };
  }

  const XHR = win.XMLHttpRequest;
  if (XHR) {
    const open = XHR.prototype.open;
    const send = XHR.prototype.send;
    XHR.prototype.open = function (this: any, method: string, url: string | URL, ...rest: any[]) {
      this.__pf = { method: method.toUpperCase(), url: String(url) };
      return (open as any).call(this, method, url, ...rest);
    };
    XHR.prototype.send = function (this: any, body?: Document | XMLHttpRequestBodyInit | null) {
      const meta = this.__pf ?? { method: "GET", url: "" };
      const started = Date.now();
      const id = `hook-x${++seq}`;
      this.addEventListener("loadend", () => {
        const headers: Record<string, string> = {};
        String(this.getAllResponseHeaders() ?? "")
          .trim()
          .split(/[\r\n]+/)
          .forEach((line: string) => {
            const i = line.indexOf(":");
            if (i > 0) headers[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
          });
        post("network", {
          id, ts: started, method: meta.method, url: this.responseURL || meta.url, type: "XHR", status: this.status,
          statusText: this.statusText, responseHeaders: headers, requestBody: typeof body === "string" ? body.slice(0, 10000) : undefined,
          mimeType: headers["content-type"], durationMs: Date.now() - started, failed: this.status === 0 ? "network error/aborted" : undefined, source: "page-hook",
        });
      });
      return send.call(this, body as any);
    };
  }
}
