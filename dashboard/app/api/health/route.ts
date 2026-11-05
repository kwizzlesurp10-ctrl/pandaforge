import { BRIDGE_URL, bridgeFetch } from "@/lib/bridge";
import { supabaseEnabled } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export async function GET() {
  let bridge: unknown = null;
  let error: string | undefined;
  try {
    const r = await bridgeFetch("/health", { signal: AbortSignal.timeout(4000) });
    bridge = await r.json();
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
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
