import { BRIDGE_URL, authorize, bridgeFetch } from "@/lib/bridge";
import { supabaseEnabled } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  let bridge: unknown = null;
  let error: string | undefined;
  try {
    const r = await bridgeFetch("/health", { signal: AbortSignal.timeout(8000) });
    bridge = await r.json();
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  // public liveness only; the browsing state (current URL, tabs, clients) needs the same auth as the proxy
  if (bridge && typeof bridge === "object" && (await authorize(req))) {
    const b = bridge as Record<string, unknown>;
    bridge = { ok: b.ok, name: b.name, version: b.version, protocol: b.protocol, mode: b.mode, uptimeSec: b.uptimeSec, runtime: b.runtime };
  }
  return Response.json({
    ok: true,
    dashboard: "pandaforge-dashboard",
    bridgeUrl: BRIDGE_URL.replace(/\/\/.*@/, "//***@"),
    bridge,
    bridgeError: error,
    supabase: { enabled: supabaseEnabled },
    accessKeyRequired: !supabaseEnabled && (!!process.env.DASHBOARD_ACCESS_KEY || !!process.env.VERCEL || process.env.NODE_ENV === "production"),
  });
}
