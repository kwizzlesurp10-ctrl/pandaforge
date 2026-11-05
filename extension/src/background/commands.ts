/** Command executor — every bridge/MCP/UI command lands here. */
import { buildHar } from "@pandaforge/core/har";
import type { CommandArgs, CommandName, ScreenshotResult, Target, TabInfo } from "@pandaforge/core/protocol";
import { attach, detach, onScreencastFrame, send } from "./cdp";
import { consoleBuf, emitBridge, getSettings, log, networkBuf, pushStatus, status } from "./state";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function targetTab(tabId?: number): Promise<chrome.tabs.Tab> {
  const id = tabId ?? status.targetTabId;
  if (id !== undefined) {
    try {
      return await chrome.tabs.get(id);
    } catch {
      status.targetTabId = undefined;
    }
  }
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab?.id) throw new Error("no active tab");
  return tab;
}

async function ensureContent(tabId: number) {
  try {
    const r = await chrome.tabs.sendMessage(tabId, { pf: true, op: "ping" });
    if (r?.ok) return;
  } catch {
    /* not injected yet */
  }
  await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] });
}

export async function page<T = any>(tabId: number, op: string, args?: unknown): Promise<T> {
  await ensureContent(tabId);
  const r = await chrome.tabs.sendMessage(tabId, { pf: true, op, args });
  if (!r) throw new Error(`content script did not answer (${op}) — is this a chrome:// or Web Store page?`);
  if (!r.ok) throw new Error(r.error);
  return r.result as T;
}

async function maybeAttach(tabId: number) {
  if ((await getSettings()).autoAttachDebugger) await attach(tabId).catch((e) => log("warn", `auto-attach failed: ${e.message}`));
}

// ---------- screenshots ----------
async function cropDataUrl(dataUrl: string, rect: { x: number; y: number; width: number; height: number }, dpr: number): Promise<string> {
  const blob = await (await fetch(dataUrl)).blob();
  const bmp = await createImageBitmap(blob);
  const sx = Math.max(0, Math.round(rect.x * dpr));
  const sy = Math.max(0, Math.round(rect.y * dpr));
  const w = Math.max(1, Math.min(bmp.width - sx, Math.round(rect.width * dpr)));
  const h = Math.max(1, Math.min(bmp.height - sy, Math.round(rect.height * dpr)));
  const canvas = new OffscreenCanvas(w, h);
  canvas.getContext("2d")!.drawImage(bmp, sx, sy, w, h, 0, 0, w, h);
  const out = await canvas.convertToBlob({ type: "image/png" });
  const buf = new Uint8Array(await out.arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function screenshot(tab: chrome.tabs.Tab, a: CommandArgs["screenshot"]): Promise<ScreenshotResult> {
  const tabId = tab.id!;
  const kind = a.kind ?? "viewport";
  const format = a.format ?? "png";
  const mime = `image/${format}`;
  const cdpShot = async (extra: object = {}) =>
    (await send<{ data: string }>(tabId, "Page.captureScreenshot", { format, quality: format === "jpeg" ? a.quality ?? 85 : undefined, ...extra })).data;

  if (kind === "fullPage") {
    await attach(tabId); // full-page requires CDP
    const m = await send<any>(tabId, "Page.getLayoutMetrics");
    const size = m.cssContentSize ?? m.contentSize;
    const base64 = await cdpShot({ captureBeyondViewport: true, clip: { x: 0, y: 0, width: Math.ceil(size.width), height: Math.ceil(size.height), scale: 1 } });
    return { mime, base64, width: Math.ceil(size.width), height: Math.ceil(size.height) };
  }
  if (kind === "element") {
    if (!a.target) throw new Error("element screenshot needs a target");
    const r = await page<{ rect: any }>(tabId, "scrollIntoView", a.target);
    const metrics = await page<any>(tabId, "pageMetrics");
    if (status.attached.has(tabId)) {
      const base64 = await cdpShot({ clip: { x: r.rect.x + metrics.scrollX, y: r.rect.y + metrics.scrollY, width: r.rect.width, height: r.rect.height, scale: 1 } });
      return { mime, base64, width: r.rect.width, height: r.rect.height };
    }
    const full = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "png" });
    return { mime: "image/png", base64: await cropDataUrl(full, r.rect, metrics.dpr), width: r.rect.width, height: r.rect.height };
  }
  let annotations: ScreenshotResult["annotations"];
  if (kind === "annotated") {
    annotations = await page(tabId, "annotate");
    await sleep(60);
  }
  try {
    if (status.attached.has(tabId)) return { mime, base64: await cdpShot(), annotations };
    if (!tab.active) await chrome.tabs.update(tabId, { active: true });
    const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format, quality: a.quality });
    return { mime, base64: dataUrl.split(",")[1], annotations };
  } finally {
    if (kind === "annotated") await page(tabId, "clearAnnotations").catch(() => {});
  }
}

// ---------- trusted input via CDP ----------
async function trustedClick(tabId: number, t: Target, button: "left" | "right" | "middle" = "left", clickCount = 1) {
  await attach(tabId);
  const { center } = await page<any>(tabId, "scrollIntoView", t);
  const base = { x: center.x, y: center.y, button, clickCount };
  await send(tabId, "Input.dispatchMouseEvent", { ...base, type: "mouseMoved", button: "none", clickCount: 0 });
  await send(tabId, "Input.dispatchMouseEvent", { ...base, type: "mousePressed" });
  await send(tabId, "Input.dispatchMouseEvent", { ...base, type: "mouseReleased" });
}

// ---------- recording ----------
let videoChunks: { seq: number; b64: string }[] = [];
let videoMime = "video/webm";
let videoDone: ((v: void) => void) | null = null;
let unFrame: (() => void) | null = null;

export function handleRecorderMessage(msg: any) {
  if (msg.type === "record-chunk") {
    videoChunks.push({ seq: msg.seq, b64: msg.b64 });
    videoMime = msg.mime;
  } else if (msg.type === "record-done") {
    videoDone?.();
  }
}

async function ensureOffscreen() {
  const ctx = await chrome.runtime.getContexts({ contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT] });
  if (ctx.length) return;
  await chrome.offscreen.createDocument({
    url: "offscreen.html",
    reasons: [chrome.offscreen.Reason.USER_MEDIA],
    justification: "Record the target tab via tabCapture + MediaRecorder",
  });
}

function joinB64(parts: string[]): string {
  const bufs = parts.map((p) => Uint8Array.from(atob(p), (c) => c.charCodeAt(0)));
  const total = bufs.reduce((n, b) => n + b.length, 0);
  const all = new Uint8Array(total);
  let o = 0;
  for (const b of bufs) {
    all.set(b, o);
    o += b.length;
  }
  let bin = "";
  for (let i = 0; i < all.length; i += 0x8000) bin += String.fromCharCode(...all.subarray(i, i + 0x8000));
  return btoa(bin);
}

export async function recordStart(tab: chrome.tabs.Tab, a: CommandArgs["record_start"]) {
  if (status.recording) throw new Error("already recording");
  const tabId = tab.id!;
  let mode = a.mode ?? "video";
  if (mode === "video") {
    try {
      const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId });
      await ensureOffscreen();
      videoChunks = [];
      const r = await chrome.runtime.sendMessage({ target: "offscreen", type: "start", streamId, fps: a.fps ?? 30 });
      if (!r?.ok) throw new Error(r?.error ?? "offscreen failed");
    } catch (e: any) {
      log("warn", `tabCapture unavailable (${e.message}) — falling back to CDP screencast. Tip: click the PandaForge icon on the tab first to grant capture.`);
      mode = "screencast";
    }
  }
  if (mode === "screencast") {
    await attach(tabId);
    let frames = 0;
    unFrame = onScreencastFrame((fromTab, f) => {
      if (fromTab !== status.recording?.tabId) return;
      frames++;
      if (status.recording) status.recording.frames = frames;
      emitBridge("frame", { tabId: fromTab, data: f.data, metadata: f.metadata, seq: frames });
    });
    await send(tabId, "Page.startScreencast", { format: "jpeg", quality: a.quality ?? 70, everyNthFrame: 1 });
  }
  status.recording = { mode, tabId, started: Date.now(), frames: 0 };
  pushStatus();
  log("ok", `⏺ recording (${mode}) tab ${tabId}`);
  return { mode, tabId };
}

export async function recordStop(opts: { download?: boolean } = {}) {
  const rec = status.recording;
  if (!rec) throw new Error("not recording");
  const durationMs = Date.now() - rec.started;
  status.recording = null;
  pushStatus();
  if (rec.mode === "screencast") {
    await send(rec.tabId, "Page.stopScreencast").catch(() => {});
    unFrame?.();
    unFrame = null;
    log("ok", `⏹ screencast stopped: ${rec.frames} frames`);
    return { mode: rec.mode, frames: rec.frames, durationMs, note: "JPEG frames were streamed to the bridge (topic: frame); bridge muxes MP4 via ffmpeg." };
  }
  const done = new Promise<void>((r) => (videoDone = r));
  await chrome.runtime.sendMessage({ target: "offscreen", type: "stop" });
  await Promise.race([done, sleep(5000)]);
  videoDone = null;
  const base64 = joinB64(videoChunks.sort((x, y) => x.seq - y.seq).map((c) => c.b64));
  videoChunks = [];
  log("ok", `⏹ video stopped: ${Math.round((base64.length * 3) / 4 / 1024)} KiB WebM`);
  if (opts.download) {
    await chrome.downloads.download({ url: `data:${videoMime.split(";")[0]};base64,${base64}`, filename: `pandaforge-${Date.now()}.webm` });
    return { mode: rec.mode, durationMs, mime: videoMime, note: "downloaded" };
  }
  return { mode: rec.mode, durationMs, mime: videoMime, base64 };
}

// ---------- the dispatcher ----------
export async function execute(cmd: CommandName | "attach" | "detach" | "settings", args: any = {}, tabIdIn?: number): Promise<unknown> {
  const tab = await targetTab(tabIdIn ?? args?.tabId);
  const tabId = tab.id!;
  log("cmd", `${cmd}`, args);
  switch (cmd) {
    case "snapshot":
      await maybeAttach(tabId);
      return page(tabId, "snapshot", args);
    case "markdown":
      return page(tabId, "markdown", args);
    case "screenshot":
      return screenshot(tab, args);
    case "click":
      if (args.trusted) {
        await trustedClick(tabId, args, args.button, args.clickCount);
        return { clicked: true, trusted: true };
      }
      return page(tabId, "click", args);
    case "type":
      if (args.trusted) {
        await trustedClick(tabId, args);
        for (const ch of String(args.text)) {
          await send(tabId, "Input.insertText", { text: ch });
          if (args.delayMs) await sleep(args.delayMs);
        }
        if (args.submit) {
          for (const type of ["keyDown", "keyUp"]) await send(tabId, "Input.dispatchKeyEvent", { type, key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: type === "keyDown" ? "\r" : undefined });
        }
        return { typed: String(args.text).length, trusted: true };
      }
      return page(tabId, "type", args);
    case "scroll":
      return page(tabId, "scroll", args);
    case "hover":
      if (args.trusted) {
        await attach(tabId);
        const { center } = await page<any>(tabId, "scrollIntoView", args);
        await send(tabId, "Input.dispatchMouseEvent", { type: "mouseMoved", x: center.x, y: center.y });
        return { hovered: true, trusted: true };
      }
      return page(tabId, "hover", args);
    case "drag":
      return page(tabId, "drag", args);
    case "console_logs": {
      let list = consoleBuf.get(tabId) ?? [];
      if (args.level) list = list.filter((e) => e.level === args.level);
      const out = list.slice(-(args.limit ?? 200));
      if (args.clear) consoleBuf.delete(tabId);
      return { tabId, cdp: status.attached.has(tabId), entries: out };
    }
    case "network_log": {
      let list = [...(networkBuf.get(tabId)?.values() ?? [])];
      if (args.filter) list = list.filter((e) => e.url.includes(args.filter));
      const out = list.slice(-(args.limit ?? 200));
      if (args.clear) networkBuf.delete(tabId);
      return { tabId, cdp: status.attached.has(tabId), entries: out };
    }
    case "har_export": {
      let list = [...(networkBuf.get(tabId)?.values() ?? [])];
      if (args.filter) list = list.filter((e) => e.url.includes(args.filter));
      return buildHar(list, [{ url: tab.url ?? "", title: tab.title ?? "" }], "PandaForge Extension");
    }
    case "record_start":
      return recordStart(tab, args);
    case "record_stop":
      return recordStop(args);
    case "navigate": {
      await chrome.tabs.update(tabId, { url: args.url });
      await waitForLoad(tabId);
      const t = await chrome.tabs.get(tabId);
      return { url: t.url, title: t.title };
    }
    case "tabs":
      return tabsCmd(args);
    case "attach":
      await attach(tabId);
      return { attached: tabId };
    case "detach":
      await detach(tabId);
      return { detached: tabId };
    default:
      throw new Error(`unknown command ${cmd}`);
  }
}

function waitForLoad(tabId: number, timeout = 30000) {
  return new Promise<void>((resolve) => {
    const t = setTimeout(done, timeout);
    function done() {
      clearTimeout(t);
      chrome.tabs.onUpdated.removeListener(l);
      resolve();
    }
    const l = (id: number, info: chrome.tabs.OnUpdatedInfo) => id === tabId && info.status === "complete" && done();
    chrome.tabs.onUpdated.addListener(l);
  });
}

async function tabsCmd(a: CommandArgs["tabs"]): Promise<unknown> {
  const action = a.action ?? "list";
  if (action === "new") {
    const t = await chrome.tabs.create({ url: a.url ?? "about:blank" });
    status.targetTabId = t.id;
    pushStatus();
    return { id: t.id, url: a.url };
  }
  if (action === "switch") {
    const t = await chrome.tabs.update(Number(a.id), { active: true });
    status.targetTabId = t?.id;
    pushStatus();
    return { switched: t?.id };
  }
  if (action === "close") {
    await chrome.tabs.remove(Number(a.id));
    if (status.targetTabId === Number(a.id)) status.targetTabId = undefined;
    return { closed: a.id };
  }
  const tabs = await chrome.tabs.query({});
  const out: TabInfo[] = tabs.map((t) => ({ id: t.id!, url: t.url ?? "", title: t.title ?? "", active: t.id === status.targetTabId || (status.targetTabId === undefined && !!t.active) }));
  return out;
}
