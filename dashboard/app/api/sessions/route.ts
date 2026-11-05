import { accessDenied, bridgeFetch } from "@/lib/bridge";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = accessDenied(req);
  if (denied) return denied;
  try {
    const r = await bridgeFetch("/api/sessions", { signal: AbortSignal.timeout(8000) });
    return new Response(r.body, { status: r.status, headers: { "content-type": "application/json" } });
  } catch (e) {
    return Response.json({ ok: false, error: `bridge unreachable: ${e instanceof Error ? e.message : e}` }, { status: 502 });
  }
}
