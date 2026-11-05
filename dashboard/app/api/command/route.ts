import { authorize, bridgeFetch } from "@/lib/bridge";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ALLOWED = new Set(["snapshot", "markdown", "screenshot", "click", "type", "scroll", "hover", "drag", "console_logs", "network_log", "har_export", "record_start", "record_stop", "navigate", "tabs"]);

export async function POST(req: Request) {
  const denied = await authorize(req);
  if (denied) return denied;
  const body = await req.json().catch(() => null);
  if (!body || !ALLOWED.has(body.cmd)) return Response.json({ ok: false, error: "unknown or missing cmd" }, { status: 400 });
  try {
    const r = await bridgeFetch("/api/command", { method: "POST", body: JSON.stringify({ cmd: body.cmd, args: body.args ?? {}, tabId: body.tabId }) });
    return new Response(r.body, { status: r.status, headers: { "content-type": "application/json" } });
  } catch (e) {
    return Response.json({ ok: false, error: `bridge unreachable: ${e instanceof Error ? e.message : e}` }, { status: 502 });
  }
}
