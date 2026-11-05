import "server-only";

/**
 * Server-side helper for talking to the PandaForge bridge. The bridge token never reaches the browser.
 * Vercel functions can't hold the bridge's persistent WebSockets, so the bridge runs elsewhere
 * (Docker / Render / Fly / HF Space / your laptop via a tunnel) and this dashboard proxies to it.
 */
export const BRIDGE_URL = (process.env.PANDAFORGE_BRIDGE_URL ?? "http://localhost:8787").replace(/\/$/, "");

export async function bridgeFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (process.env.PANDAFORGE_TOKEN) headers.set("authorization", `Bearer ${process.env.PANDAFORGE_TOKEN}`);
  headers.set("content-type", "application/json");
  return fetch(`${BRIDGE_URL}${path}`, { ...init, headers, cache: "no-store", signal: init.signal ?? AbortSignal.timeout(55_000) });
}

/** Guards the proxy routes. Set DASHBOARD_ACCESS_KEY in production — on Vercel it is required. */
export function accessDenied(req: Request): Response | null {
  const key = process.env.DASHBOARD_ACCESS_KEY;
  if (!key) {
    if (process.env.VERCEL || process.env.NODE_ENV === "production" && process.env.PANDAFORGE_DASHBOARD_PUBLIC !== "1") {
      return Response.json({ ok: false, error: "Set DASHBOARD_ACCESS_KEY on the server to enable the bridge proxy." }, { status: 403 });
    }
    return null;
  }
  return req.headers.get("x-dashboard-key") === key ? null : Response.json({ ok: false, error: "bad dashboard key" }, { status: 401 });
}
