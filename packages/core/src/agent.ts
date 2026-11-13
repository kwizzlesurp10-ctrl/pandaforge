import { annotate, center, clearAnnotations, doScroll, rectOf, resolveTarget, synthClick, synthDrag, synthHover, synthType } from "./actions";
import { toMarkdown } from "./markdown";
import type { CommandArgs, MarkdownOptions, ScrollOptions, SnapshotOptions, Target } from "./protocol";
import { RefRegistry } from "./refs";
import { takeSnapshot } from "./snapshot";

/** The in-page agent: same brain in the extension content script and in Playwright-injected pages. */
export function createPageAgent(doc: Document = document) {
  const refs = new RefRegistry(doc);
  let lastSnapshotRefs: string[] = [];
  const api = {
    version: "0.1.0",
    snapshot(opts: SnapshotOptions = {}) {
      const res = takeSnapshot(doc, refs, opts);
      lastSnapshotRefs = [...res.text.matchAll(/\[ref=(@e\d+)\]/g)].map((m) => m[1]);
      return res;
    },
    markdown(opts: MarkdownOptions = {}) {
      return toMarkdown(doc, opts);
    },
    resolve(t: Target) {
      const el = resolveTarget(doc, refs, t);
      return { ref: refs.refFor(el), tag: el.tagName.toLowerCase(), rect: rectOf(el), center: center(el) };
    },
    async scrollIntoView(t: Target) {
      const el = resolveTarget(doc, refs, t);
      el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" as ScrollBehavior });
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      return { ref: refs.refFor(el), rect: rectOf(el), center: center(el) };
    },
    async click(a: CommandArgs["click"]) {
      const el = resolveTarget(doc, refs, a);
      await synthClick(el, a.button, a.clickCount);
      return { clicked: refs.refFor(el), tag: el.tagName.toLowerCase() };
    },
    async type(a: CommandArgs["type"]) {
      const el = resolveTarget(doc, refs, a);
      await synthType(el, a.text, a.delayMs ?? 0, a.clear, a.submit);
      return { typed: a.text.length, into: refs.refFor(el) };
    },
    async hover(t: Target) {
      const el = resolveTarget(doc, refs, t);
      await synthHover(el);
      return { hovered: refs.refFor(el) };
    },
    async drag(a: CommandArgs["drag"]) {
      const src = resolveTarget(doc, refs, a.from);
      const dst = resolveTarget(doc, refs, a.to);
      await synthDrag(src, dst);
      return { dragged: refs.refFor(src), onto: refs.refFor(dst) };
    },
    scroll(o: ScrollOptions) {
      return doScroll(doc, refs, o);
    },
    annotate(refList?: string[]) {
      if (!refList?.length) {
        if (!lastSnapshotRefs.length) api.snapshot({ interactiveOnly: true });
        refList = lastSnapshotRefs;
      }
      return annotate(doc, refs, refList);
    },
    /** Tag an element with an attribute so a native tool (Playwright locator) can grab it. */
    mark(a: Target & { attr?: string }) {
      const el = resolveTarget(doc, refs, a);
      const attr = a.attr ?? "data-pf-mark";
      doc.querySelectorAll(`[${attr}]`).forEach((n) => n.removeAttribute(attr));
      el.setAttribute(attr, "1");
      return { ref: refs.refFor(el), selector: `[${attr}="1"]` };
    },
    unmark(attr = "data-pf-mark") {
      doc.querySelectorAll(`[${attr}]`).forEach((n) => n.removeAttribute(attr));
      return true;
    },
    clearAnnotations() {
      clearAnnotations(doc);
      return true;
    },
    pageMetrics() {
      const de = doc.documentElement;
      const win = doc.defaultView!;
      return {
        width: Math.max(de.scrollWidth, doc.body?.scrollWidth ?? 0),
        height: Math.max(de.scrollHeight, doc.body?.scrollHeight ?? 0),
        viewportWidth: win.innerWidth,
        viewportHeight: win.innerHeight,
        dpr: win.devicePixelRatio,
        scrollX: win.scrollX,
        scrollY: win.scrollY,
      };
    },
    refStats() {
      return refs.stats();
    },
    elementForRef(ref: string) {
      return refs.resolve(ref);
    },
  };
  return api;
}

export type PageAgent = ReturnType<typeof createPageAgent>;
