import { newId, type CommandArgs, type CommandName, type ResponseMsg } from "@pandaforge/core/protocol";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { WebSocket } from "ws";
import { bus } from "../bus";
import type { Config } from "../config";
import { log } from "../log";
import { FrameRecorder, webmToMp4 } from "../recorder";
import type { Driver } from "./types";

/** Routes commands to the MV3 extension over its WebSocket (the user's real, logged-in Chrome). */
export class ExtensionDriver implements Driver {
  readonly mode = "extension" as const;
  private sock?: WebSocket;
  private agent?: string;
  private pending = new Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void; timer: NodeJS.Timeout }>();
  private recorder?: FrameRecorder;

  constructor(private cfg: Config) {
    bus.on("event", (ev) => {
      if (ev.topic === "frame" && this.recorder) {
        const d = ev.data as { data: string; metadata?: { timestamp?: number } };
        this.recorder.add(d.data, d.metadata?.timestamp);
      }
    });
  }

  async start() {
    log.info("extension mode: waiting for the PandaForge extension to connect on /ext");
  }

  attachSocket(sock: WebSocket, agent?: string) {
    if (this.sock && this.sock !== sock) {
      log.warn("a new extension connected — replacing the previous one");
      this.sock.close(4000, "replaced");
    }
    this.sock = sock;
    this.agent = agent;
    sock.on("close", () => {
      if (this.sock === sock) {
        this.sock = undefined;
        log.warn("extension disconnected");
        for (const [id, p] of this.pending) {
          clearTimeout(p.timer);
          p.reject(new Error("extension disconnected"));
          this.pending.delete(id);
        }
      }
    });
  }

  handleResponse(msg: ResponseMsg) {
    const p = this.pending.get(msg.id);
    if (!p) return;
    clearTimeout(p.timer);
    this.pending.delete(msg.id);
    msg.ok ? p.resolve(msg.result) : p.reject(new Error(msg.error ?? "extension error"));
  }

  private send(cmd: string, args: unknown, tabId?: number, timeoutMs = 60000): Promise<unknown> {
    const sock = this.sock;
    if (!sock || sock.readyState !== sock.OPEN) {
      return Promise.reject(new Error("no extension connected — load extension/dist unpacked and set the bridge URL/token in its side panel"));
    }
    const id = newId("ext");
    return new Promise((resolvePromise, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`extension timed out on ${cmd}`));
      }, timeoutMs);
      this.pending.set(id, { resolve: resolvePromise, reject, timer });
      sock.send(JSON.stringify({ kind: "request", id, cmd, args, tabId }));
    });
  }

  async exec<C extends CommandName>(cmd: C, args: CommandArgs[C], tabId?: number): Promise<unknown> {
    if (cmd === "record_start") {
      const r: any = await this.send(cmd, args, tabId);
      if (r?.mode === "screencast") this.recorder = new FrameRecorder(this.cfg.recordDir);
      return r;
    }
    if (cmd === "record_stop") {
      const r: any = await this.send(cmd, args, tabId, 120000);
      if (this.recorder) {
        const rec = this.recorder;
        this.recorder = undefined;
        return { ...r, ...(await rec.finish()) };
      }
      if (r?.base64) {
        mkdirSync(this.cfg.recordDir, { recursive: true });
        const webm = resolve(this.cfg.recordDir, `pf-tab-${Date.now()}.webm`);
        writeFileSync(webm, Buffer.from(r.base64, "base64"));
        const mp4 = await webmToMp4(webm).catch(() => undefined);
        delete r.base64;
        return { ...r, path: mp4 ?? webm, webm };
      }
      return r;
    }
    return this.send(cmd, args, tabId);
  }

  info() {
    return { mode: this.mode, connected: !!this.sock, agent: this.agent, pending: this.pending.size, recording: !!this.recorder };
  }

  async close() {
    this.sock?.close(1001, "bridge shutting down");
  }
}
