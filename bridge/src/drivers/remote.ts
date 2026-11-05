import type { CommandArgs, CommandName } from "@pandaforge/core/protocol";
import type { Driver } from "./types";

/** Talks to an already-running bridge over HTTP — used by the stdio MCP server when a bridge owns the port. */
export class RemoteDriver implements Driver {
  readonly mode = "remote" as const;
  constructor(private baseUrl: string, private token?: string) {}
  async start() {
    const r = await fetch(new URL("/health", this.baseUrl));
    if (!r.ok) throw new Error(`bridge at ${this.baseUrl} unhealthy: ${r.status}`);
  }
  async close() {}
  async exec<C extends CommandName>(cmd: C, args: CommandArgs[C], tabId?: number) {
    const r = await fetch(new URL("/api/command", this.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", ...(this.token ? { authorization: `Bearer ${this.token}` } : {}) },
      body: JSON.stringify({ cmd, args, tabId }),
    });
    const body = (await r.json().catch(() => ({}))) as { ok?: boolean; result?: unknown; error?: string };
    if (!r.ok || !body.ok) throw new Error(body.error ?? `bridge HTTP ${r.status}`);
    return body.result;
  }
  info() {
    return { mode: this.mode, baseUrl: this.baseUrl };
  }
}
