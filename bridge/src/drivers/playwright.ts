import { buildHar } from "@pandaforge/core/har";
import type { CommandArgs, CommandName, ConsoleEntry, NetworkEntry, ScreenshotResult, TabInfo, Target } from "@pandaforge/core/protocol";
import { mkdirSync, renameSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, type Browser, type BrowserContext, type CDPSession, type Page, type Request } from "playwright";
import { bus } from "../bus";
import type { Config } from "../config";
import { log } from "../log";
import { FrameRecorder, webmToMp4 } from "../recorder";
import { injectSource } from "./inject";
import type { Driver } from "./types";

const MAX = 1000;

export class PlaywrightDriver implements Driver {
  browser?: Browser;
  context?: BrowserContext;
  page?: Page;
  private consoleBuf: ConsoleEntry[] = [];
  private net = new Map<Request, NetworkEntry>();
  private reqSeq = 0;
  private wired = new WeakSet<Page>();
  private rec?: { kind: "screencast"; cdp: CDPSession; recorder: FrameRecorder; page: Page } | { kind: "video"; ctx: BrowserContext; page: Page; prev: Page; started: number };

  constructor(readonly mode: "launch" | "attach", private cfg: Config) {}

  async start() {
    if (this.mode === "attach") {
      log.info(`attaching to live Chrome at ${this.cfg.cdpUrl} (same cookies, tabs, logins)`);
      this.browser = await chromium.connectOverCDP(this.cfg.cdpUrl);
      this.context = this.browser.contexts()[0] ?? (await this.browser.newContext());
      this.page = this.context.pages().find((p) => !p.url().startsWith("devtools://")) ?? (await this.context.newPage());
    } else {
      log.info(`launching Chromium (${this.cfg.headless ? "headless" : "headed"})`);
      this.browser = await chromium.launch({
        headless: this.cfg.headless,
        executablePath: this.cfg.executablePath,
        args: ["--disable-blink-features=AutomationControlled", ...this.cfg.chromiumArgs],
      });
      this.context = await this.browser.newContext({ viewport: this.cfg.viewport });
      this.page = await this.context.newPage();
    }
    await this.prepContext(this.context);
    if (this.cfg.startUrl) await this.page.goto(this.cfg.startUrl, { waitUntil: "domcontentloaded" });
  }

  private async prepContext(ctx: BrowserContext) {
    await ctx.addInitScript({ content: injectSource() });
    ctx.pages().forEach((p) => this.wire(p));
    ctx.on("page", async (p) => {
      this.wire(p);
      if (this.cfg.followNewTabs && (await p.opener().catch(() => null))) {
        log.info(`👣 following new tab: ${p.url() || "(loading)"}`);
        this.page = p;
        if (this.rec?.kind === "screencast") this.restartScreencast(p).catch((e) => log.warn(`screencast follow failed: ${e.message}`));
      }
    });
  }

  private wire(p: Page) {
    if (this.wired.has(p)) return;
    this.wired.add(p);
    p.on("console", (m) => {
      const t = m.type();
      const level = (t === "warning" ? "warn" : ["log", "info", "warn", "error", "debug"].includes(t) ? t : "log") as ConsoleEntry["level"];
      this.pushConsole({ ts: Date.now(), level, text: m.text(), url: m.location().url, source: "playwright" });
    });
    p.on("pageerror", (err) => this.pushConsole({ ts: Date.now(), level: "exception", text: `${err.name}: ${err.message}\n${err.stack ?? ""}`, url: p.url(), source: "playwright" }));
    p.on("request", (r) => {
      this.net.set(r, {
        id: `pw${++this.reqSeq}`,
        ts: Date.now(),
        method: r.method(),
        url: r.url(),
        type: r.resourceType(),
        requestHeaders: r.headers(),
        requestBody: r.postData()?.slice(0, 65536) ?? undefined,
        source: "playwright",
      });
      if (this.net.size > MAX) this.net.delete(this.net.keys().next().value!);
    });
    p.on("response", (res) => {
      const e = this.net.get(res.request());
      if (!e) return;
      e.status = res.status();
      e.statusText = res.statusText();
      e.responseHeaders = res.headers();
      e.mimeType = res.headers()["content-type"];
    });
    const done = async (r: Request, failed?: string) => {
      const e = this.net.get(r);
      if (!e) return;
      e.durationMs = Date.now() - e.ts;
      if (failed) e.failed = failed;
      try {
        const sizes = await r.sizes();
        e.encodedDataLength = sizes.responseBodySize + sizes.responseHeadersSize;
      } catch {
        /* gone */
      }
      bus.publish("network", e);
    };
    p.on("requestfinished", (r) => void done(r));
    p.on("requestfailed", (r) => void done(r, r.failure()?.errorText ?? "failed"));
    p.on("close", () => {
      if (this.page === p) this.page = this.context?.pages().find((x) => x !== p);
    });
  }

  private pushConsole(e: ConsoleEntry) {
    this.consoleBuf.push(e);
    if (this.consoleBuf.length > MAX) this.consoleBuf.shift();
    bus.publish("console", e);
  }

  private async cur(): Promise<Page> {
    if (!this.page || this.page.isClosed()) {
      this.page = this.context!.pages().find((p) => !p.isClosed()) ?? (await this.context!.newPage());
    }
    return this.page;
  }

  /** Call the in-page agent (injects it if the page predates addInitScript, e.g. attach mode). */
  async agent<T = any>(fn: string, arg?: unknown): Promise<T> {
    const page = await this.cur();
    const has = await page.evaluate(() => !!(window as any).__pandaforge).catch(() => false);
    if (!has) await page.evaluate(injectSource());
    return page.evaluate(([f, a]) => (window as any).__pandaforge[f as string](a), [fn, arg] as const) as Promise<T>;
  }

  private async centerOf(t: Target) {
    const r = await this.agent<{ center: { x: number; y: number } }>("scrollIntoView", t);
    return r.center;
  }

  async exec<C extends CommandName>(cmd: C, a: CommandArgs[C]): Promise<unknown> {
    const page = await this.cur();
    const args: any = a ?? {};
    switch (cmd) {
      case "snapshot":
        return this.agent("snapshot", args);
      case "markdown":
        return this.agent("markdown", args);
      case "screenshot":
        return this.screenshot(page, args);
      case "click": {
        if (args.trusted === false) return this.agent("click", args);
        const c = await this.centerOf(args);
        await page.mouse.click(c.x, c.y, { button: args.button ?? "left", clickCount: args.clickCount ?? 1 });
        return { clicked: true, at: c };
      }
      case "type": {
        if (args.trusted === false) return this.agent("type", args);
        if (args.ref || args.selector || args.text || args.role) {
          const c = await this.centerOf(args);
          await page.mouse.click(c.x, c.y);
        }
        if (args.clear) {
          await page.keyboard.press("ControlOrMeta+A");
          await page.keyboard.press("Backspace");
        }
        await page.keyboard.type(String(args.text), { delay: args.delayMs ?? 0 });
        if (args.submit) await page.keyboard.press("Enter");
        return { typed: String(args.text).length };
      }
      case "scroll":
        return this.agent("scroll", args);
      case "hover": {
        const c = await this.centerOf(args);
        await page.mouse.move(c.x, c.y, { steps: 5 });
        return { hovered: true, at: c };
      }
      case "drag": {
        const from = await this.centerOf(args.from);
        const to = await this.agent<{ center: { x: number; y: number } }>("resolve", args.to);
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(to.center.x, to.center.y, { steps: 12 });
        await page.mouse.up();
        return { dragged: true, from, to: to.center };
      }
      case "console_logs": {
        let list = this.consoleBuf;
        if (args.level) list = list.filter((e) => e.level === args.level);
        const out = list.slice(-(args.limit ?? 200));
        if (args.clear) this.consoleBuf = [];
        return { entries: out };
      }
      case "network_log": {
        let list = [...this.net.values()];
        if (args.filter) list = list.filter((e) => e.url.includes(args.filter));
        const out = list.slice(-(args.limit ?? 200));
        if (args.clear) this.net.clear();
        return { entries: out };
      }
      case "har_export": {
        let list = [...this.net.values()];
        if (args.filter) list = list.filter((e) => e.url.includes(args.filter));
        return buildHar(list, [{ url: page.url(), title: await page.title() }], "PandaForge Bridge");
      }
      case "record_start":
        return this.recordStart(page, args);
      case "record_stop":
        return this.recordStop();
      case "navigate": {
        const res = await page.goto(args.url, { waitUntil: args.waitUntil ?? "load", timeout: 45000 });
        return { url: page.url(), title: await page.title(), status: res?.status() };
      }
      case "tabs":
        return this.tabs(args);
      default:
        throw new Error(`unknown command ${String(cmd)}`);
    }
  }

  private async screenshot(page: Page, a: CommandArgs["screenshot"]): Promise<ScreenshotResult> {
    const type = a.format ?? "png";
    const quality = type === "jpeg" ? a.quality ?? 85 : undefined;
    const mime = `image/${type}`;
    const kind = a.kind ?? "viewport";
    if (kind === "element") {
      if (!a.target) throw new Error("element screenshot needs a target");
      const m = await this.agent<{ selector: string }>("mark", a.target);
      try {
        const buf = await page.locator(m.selector).first().screenshot({ type, quality });
        return { mime, base64: buf.toString("base64") };
      } finally {
        await this.agent("unmark").catch(() => {});
      }
    }
    let annotations: ScreenshotResult["annotations"];
    if (kind === "annotated") annotations = await this.agent("annotate");
    try {
      const buf = await page.screenshot({ type, quality, fullPage: kind === "fullPage" });
      const vp = page.viewportSize();
      return { mime, base64: buf.toString("base64"), width: vp?.width, height: vp?.height, annotations };
    } finally {
      if (kind === "annotated") await this.agent("clearAnnotations").catch(() => {});
    }
  }

  private async startScreencast(page: Page, quality = 70) {
    const cdp = await page.context().newCDPSession(page);
    const recorder = this.rec?.kind === "screencast" ? this.rec.recorder : new FrameRecorder(this.cfg.recordDir);
    cdp.on("Page.screencastFrame", (f: any) => {
      recorder.add(f.data, f.metadata?.timestamp);
      bus.publish("frame", { data: f.data, metadata: f.metadata, seq: recorder.count });
      cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
    });
    const vp = page.viewportSize() ?? this.cfg.viewport;
    await cdp.send("Page.startScreencast", { format: "jpeg", quality, maxWidth: vp.width, maxHeight: vp.height, everyNthFrame: 1 });
    return { cdp, recorder };
  }

  private async restartScreencast(p: Page) {
    if (this.rec?.kind !== "screencast") return;
    await this.rec.cdp.send("Page.stopScreencast").catch(() => {});
    await this.rec.cdp.detach().catch(() => {});
    const { cdp, recorder } = await this.startScreencast(p);
    this.rec = { kind: "screencast", cdp, recorder, page: p };
  }

  private async recordStart(page: Page, a: CommandArgs["record_start"]) {
    if (this.rec) throw new Error("already recording");
    mkdirSync(this.cfg.recordDir, { recursive: true });
    if ((a.mode ?? "screencast") === "video") {
      if (this.mode !== "launch" || !this.browser) throw new Error("video mode needs launch mode (Playwright recordVideo); use screencast in attach mode");
      // Playwright only records at context creation → clone state into a recording context.
      const state = await this.context!.storageState();
      const ctx = await this.browser.newContext({ viewport: this.cfg.viewport, storageState: state, recordVideo: { dir: resolve(this.cfg.recordDir), size: this.cfg.viewport } });
      await this.prepContext(ctx);
      const p = await ctx.newPage();
      if (page.url().startsWith("http")) await p.goto(page.url(), { waitUntil: "domcontentloaded" });
      this.rec = { kind: "video", ctx, page: p, prev: page, started: Date.now() };
      this.page = p;
      return { mode: "video", note: "recording in a cloned context (Playwright recordVideo); the active page switched to it" };
    }
    const { cdp, recorder } = await this.startScreencast(page, a.quality);
    this.rec = { kind: "screencast", cdp, recorder, page };
    return { mode: "screencast", dir: recorder.dir };
  }

  private async recordStop() {
    const rec = this.rec;
    if (!rec) throw new Error("not recording");
    this.rec = undefined;
    if (rec.kind === "screencast") {
      await rec.cdp.send("Page.stopScreencast").catch(() => {});
      await rec.cdp.detach().catch(() => {});
      return rec.recorder.finish();
    }
    const video = rec.page.video();
    const url = rec.page.url();
    await rec.ctx.close();
    this.page = rec.prev;
    if (url.startsWith("http")) await this.page.goto(url, { waitUntil: "domcontentloaded" }).catch(() => {});
    const raw = await video?.path();
    if (!raw) return { note: "no video produced" };
    const webm = resolve(this.cfg.recordDir, `pf-video-${Date.now()}.webm`);
    renameSync(raw, webm);
    const mp4 = await webmToMp4(webm).catch((e) => (log.warn(`mp4 conversion failed: ${e.message}`), undefined));
    return { path: mp4 ?? webm, webm, mime: mp4 ? "video/mp4" : "video/webm", durationMs: Date.now() - rec.started };
  }

  private async tabs(a: CommandArgs["tabs"]): Promise<unknown> {
    const pages = this.context!.pages();
    const action = a.action ?? "list";
    if (action === "new") {
      const p = await this.context!.newPage();
      if (a.url) await p.goto(a.url, { waitUntil: "domcontentloaded" });
      this.page = p;
      return { id: this.context!.pages().indexOf(p), url: p.url() };
    }
    if (action === "switch" || action === "close") {
      const p = pages[Number(a.id)];
      if (!p) throw new Error(`no tab ${a.id}`);
      if (action === "close") {
        await p.close();
        return { closed: a.id };
      }
      this.page = p;
      await p.bringToFront();
      return { switched: a.id, url: p.url() };
    }
    const out: TabInfo[] = [];
    for (const [i, p] of pages.entries()) out.push({ id: i, url: p.url(), title: await p.title().catch(() => ""), active: p === this.page });
    return out;
  }

  info() {
    return { mode: this.mode, connected: !!this.browser?.isConnected(), url: this.page?.url(), pages: this.context?.pages().length ?? 0, recording: this.rec?.kind ?? null };
  }

  async close() {
    if (this.rec) await this.recordStop().catch(() => {});
    if (this.mode === "attach") {
      // never kill the user's real browser — just drop the CDP connection
      await this.browser?.close().catch(() => {});
    } else {
      await this.context?.close().catch(() => {});
      await this.browser?.close().catch(() => {});
    }
  }
}
