import "server-only";
import { supabaseEnabled } from "./supabase/env";
import { getVerifiedUser } from "./supabase/server";

/**
 * Server-side helper for talking to the PandaForge bridge. The bridge token never reaches the browser.
 * Works with both bridge flavours:
 *  - serverless bridge on Vercel (bridge-vercel/): fresh browser per request, no WebSockets, `batch` for multi-step flows
 *  - long-running bridge (Docker / Render / Fly / HF Space / your laptop): persistent browser + WS live feed
 */
export const BRIDGE_URL = (process.env.PANDAFORGE_BRIDGE_URL ?? "http://localhost:8787").replace(/\/$/, "");

export async function bridgeFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (process.env.PANDAFORGE_TOKEN) headers.set("authorization", `Bearer ${process.env.PANDAFORGE_TOKEN}`);
  headers.set("content-type", "application/json");
  return fetch(`${BRIDGE_URL}${path}`, { ...init, headers, cache: "no-store", signal: init.signal ?? AbortSignal.timeout(55_000) });
}

const deny = (status: number, error: string) => Response.json({ ok: false, error }, { status });

/**
 * Guards the bridge proxy routes. Order:
 *  1. `x-dashboard-key` matching DASHBOARD_ACCESS_KEY → allowed (works with or without Supabase).
 *  2. Supabase on → a verified user who is in DASHBOARD_ALLOWED_EMAILS or is PANDAFORGE_SUPABASE_OWNER_ID.
 *     (Magic-link sign-in can create accounts, so being signed in alone is not enough to drive the browser.)
 *  3. Supabase off → the original access-key rules (required on Vercel / in production).
 */
export async function authorize(req: Request): Promise<Response | null> {
  const key = process.env.DASHBOARD_ACCESS_KEY;
  if (key && req.headers.get("x-dashboard-key") === key) return null;

  if (supabaseEnabled) {
    const user = await getVerifiedUser();
    if (!user) return deny(401, "sign in required");
    const allowed = (process.env.DASHBOARD_ALLOWED_EMAILS ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const owner = process.env.PANDAFORGE_SUPABASE_OWNER_ID;
    if ((user.email && allowed.includes(user.email.toLowerCase())) || (owner && user.sub === owner)) return null;
    if (!allowed.length && !owner) return deny(403, "Set DASHBOARD_ALLOWED_EMAILS or PANDAFORGE_SUPABASE_OWNER_ID on the server to allow bridge control.");
    return deny(403, `${user.email ?? user.sub} is not allowed to drive the bridge`);
  }

  if (!key) {
    if (process.env.VERCEL || (process.env.NODE_ENV === "production" && process.env.PANDAFORGE_DASHBOARD_PUBLIC !== "1")) {
      return deny(403, "Set DASHBOARD_ACCESS_KEY (or configure Supabase Auth) on the server to enable the bridge proxy.");
    }
    return null;
  }
  return deny(401, "bad dashboard key");
}
