import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { log } from "./log";

let ffmpegOk: boolean | undefined;
export function hasFfmpeg(): boolean {
  if (ffmpegOk === undefined) {
    try {
      ffmpegOk = spawnSync(process.env.FFMPEG_PATH ?? "ffmpeg", ["-version"], { stdio: "ignore" }).status === 0;
    } catch {
      ffmpegOk = false;
    }
  }
  return ffmpegOk;
}

function ffmpeg(args: string[]): Promise<void> {
  return new Promise((res, rej) => {
    const p = spawn(process.env.FFMPEG_PATH ?? "ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => (code === 0 ? res() : rej(new Error(`ffmpeg exited ${code}: ${err.slice(-500)}`))));
    p.on("error", rej);
  });
}

/** Collects CDP screencast JPEG frames (variable frame rate) and muxes an MP4 via ffmpeg's concat demuxer. */
export class FrameRecorder {
  readonly dir: string;
  private frames: { file: string; ts: number }[] = [];
  readonly started = Date.now();

  constructor(baseDir: string, readonly name = `pf-${new Date().toISOString().replace(/[:.]/g, "-")}`) {
    this.dir = resolve(baseDir, name);
    mkdirSync(this.dir, { recursive: true });
  }

  add(jpegBase64: string, tsSeconds?: number) {
    const file = `frame_${String(this.frames.length + 1).padStart(6, "0")}.jpg`;
    writeFileSync(join(this.dir, file), Buffer.from(jpegBase64, "base64"));
    this.frames.push({ file, ts: tsSeconds ?? Date.now() / 1000 });
  }

  get count() {
    return this.frames.length;
  }

  async finish(): Promise<{ path?: string; framesDir: string; frames: number; durationMs: number; mime?: string; note?: string }> {
    const durationMs = Date.now() - this.started;
    const frames = this.frames.length;
    if (!frames) return { framesDir: this.dir, frames, durationMs, note: "no frames captured (page was static?)" };
    if (!hasFfmpeg()) return { framesDir: this.dir, frames, durationMs, note: "ffmpeg not found — JPEG frames kept on disk" };
    const lines: string[] = [];
    for (let i = 0; i < frames; i++) {
      const cur = this.frames[i];
      const next = this.frames[i + 1];
      const dur = next ? Math.max(0.001, Math.min(2, next.ts - cur.ts)) : 0.1;
      lines.push(`file '${cur.file}'`, `duration ${dur.toFixed(4)}`);
    }
    lines.push(`file '${this.frames[frames - 1].file}'`);
    writeFileSync(join(this.dir, "frames.txt"), lines.join("\n"));
    const out = resolve(this.dir, "..", `${this.name}.mp4`);
    await ffmpeg(["-f", "concat", "-safe", "0", "-i", join(this.dir, "frames.txt"), "-fps_mode", "vfr", "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-movflags", "+faststart", out]);
    if (!process.env.PANDAFORGE_KEEP_FRAMES) rmSync(this.dir, { recursive: true, force: true });
    log.ok(`🎬 MP4 forged: ${out} (${frames} frames)`);
    return { path: out, framesDir: this.dir, frames, durationMs, mime: "video/mp4" };
  }
}

export async function webmToMp4(webmPath: string): Promise<string | undefined> {
  if (!hasFfmpeg()) return undefined;
  const out = webmPath.replace(/\.webm$/, ".mp4");
  await ffmpeg(["-i", webmPath, "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-c:a", "aac", "-movflags", "+faststart", out]);
  return out;
}
