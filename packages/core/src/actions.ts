import { isVisible, nameOf, roleOf } from "./aria";
import type { Rect, ScrollOptions, Target } from "./protocol";
import type { RefRegistry } from "./refs";

export class TargetNotFound extends Error {
  constructor(t: Target) {
    super(`PandaForge: no element for target ${JSON.stringify(t)} — take a fresh snapshot`);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function* allElements(root: Document | ShadowRoot): Generator<Element> {
  const walker = (root as Document).createTreeWalker
    ? (root.ownerDocument ?? (root as Document)).createTreeWalker(root, NodeFilter.SHOW_ELEMENT)
    : null;
  if (!walker) return;
  let n = walker.nextNode() as Element | null;
  while (n) {
    yield n;
    if (n.shadowRoot) yield* allElements(n.shadowRoot);
    n = walker.nextNode() as Element | null;
  }
}

export function resolveTarget(doc: Document, refs: RefRegistry, t: Target): Element {
  if (t.ref) {
    const el = refs.resolve(t.ref);
    if (el) return el;
  }
  if (t.selector) {
    const el = doc.querySelector(t.selector) ?? deepQuery(doc, t.selector);
    if (el) return el;
  }
  const match = (hay: string, needle: string) =>
    t.exact ? hay.trim().toLowerCase() === needle.trim().toLowerCase() : hay.toLowerCase().includes(needle.toLowerCase());
  if (t.role) {
    for (const el of allElements(doc)) {
      if (roleOf(el) !== t.role || !isVisible(el)) continue;
      if (!t.name || match(nameOf(el), t.name)) return el;
    }
  }
  if (t.text) {
    // Prefer the smallest visible element whose text matches, favouring interactive ones.
    let best: Element | null = null;
    let bestLen = Infinity;
    for (const el of allElements(doc)) {
      if (["SCRIPT", "STYLE", "HTML", "BODY", "HEAD"].includes(el.tagName)) continue;
      const txt = (el as HTMLElement).innerText ?? el.textContent ?? "";
      const label = nameOf(el);
      if (!(match(txt, t.text) || match(label, t.text))) continue;
      if (!isVisible(el)) continue;
      const interactiveBonus = /^(A|BUTTON|INPUT|SELECT|TEXTAREA|SUMMARY|LABEL)$/.test(el.tagName) ? -10000 : 0;
      const len = txt.length + interactiveBonus;
      if (len < bestLen) {
        best = el;
        bestLen = len;
      }
    }
    if (best) return best;
  }
  throw new TargetNotFound(t);
}

function deepQuery(root: Document | ShadowRoot, sel: string): Element | null {
  for (const el of allElements(root as Document)) {
    if (el.shadowRoot) {
      const hit = el.shadowRoot.querySelector(sel) ?? deepQuery(el.shadowRoot, sel);
      if (hit) return hit;
    }
  }
  return null;
}

/** Bounding rect in top-level viewport CSS pixels (adds same-origin iframe offsets). */
export function rectOf(el: Element): Rect {
  const r = el.getBoundingClientRect();
  let x = r.left;
  let y = r.top;
  let win: Window | null = el.ownerDocument.defaultView;
  while (win && win !== win.parent) {
    try {
      const fe = win.frameElement;
      if (!fe) break;
      const fr = fe.getBoundingClientRect();
      x += fr.left + (fe as HTMLElement).clientLeft;
      y += fr.top + (fe as HTMLElement).clientTop;
      win = win.parent;
    } catch {
      break;
    }
  }
  return { x, y, width: r.width, height: r.height };
}

export function center(el: Element) {
  const r = rectOf(el);
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, rect: r };
}

function mouse(el: Element, type: string, extra: MouseEventInit = {}) {
  const { x, y } = center(el);
  const Ctor = type.startsWith("pointer") ? PointerEvent : MouseEvent;
  el.dispatchEvent(new Ctor(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, view: el.ownerDocument.defaultView, ...extra }));
}

export async function scrollIntoViewIfNeeded(el: Element) {
  const r = el.getBoundingClientRect();
  const vh = el.ownerDocument.defaultView?.innerHeight ?? 0;
  if (r.top < 0 || r.bottom > vh) {
    el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" as ScrollBehavior });
    await sleep(30);
  }
}

export async function synthClick(el: Element, button: "left" | "right" | "middle" = "left", clickCount = 1) {
  await scrollIntoViewIfNeeded(el);
  const b = { left: 0, middle: 1, right: 2 }[button];
  for (let i = 1; i <= clickCount; i++) {
    mouse(el, "pointerover");
    mouse(el, "mouseover");
    mouse(el, "pointerdown", { button: b, detail: i });
    mouse(el, "mousedown", { button: b, detail: i });
    (el as HTMLElement).focus?.();
    mouse(el, "pointerup", { button: b, detail: i });
    mouse(el, "mouseup", { button: b, detail: i });
    if (button === "left") (el as HTMLElement).click?.();
    else if (button === "right") mouse(el, "contextmenu", { button: 2 });
    else mouse(el, "auxclick", { button: 1 });
  }
  if (clickCount === 2) mouse(el, "dblclick", { detail: 2 });
}

function setNativeValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  // Bypass React/Vue value trackers so frameworks see the change.
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  setter ? setter.call(el, value) : (el.value = value);
}

export async function synthType(el: Element, text: string, delayMs = 0, clear = false, submit = false) {
  await scrollIntoViewIfNeeded(el);
  const he = el as HTMLElement;
  he.focus();
  const isField = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
  if (clear) {
    if (isField) setNativeValue(el as HTMLInputElement, "");
    else if (he.isContentEditable) he.textContent = "";
    el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "deleteContentBackward" }));
  }
  for (const ch of text) {
    const key = { key: ch, bubbles: true, cancelable: true, composed: true };
    const down = el.dispatchEvent(new KeyboardEvent("keydown", key));
    el.dispatchEvent(new KeyboardEvent("keypress", key));
    if (down) {
      el.dispatchEvent(new InputEvent("beforeinput", { bubbles: true, cancelable: true, data: ch, inputType: "insertText" }));
      if (isField) setNativeValue(el as HTMLInputElement, (el as HTMLInputElement).value + ch);
      else if (he.isContentEditable) el.ownerDocument.execCommand("insertText", false, ch);
      el.dispatchEvent(new InputEvent("input", { bubbles: true, data: ch, inputType: "insertText" }));
    }
    el.dispatchEvent(new KeyboardEvent("keyup", key));
    if (delayMs) await sleep(delayMs);
  }
  el.dispatchEvent(new Event("change", { bubbles: true }));
  if (submit) {
    const enter = { key: "Enter", code: "Enter", keyCode: 13, bubbles: true, cancelable: true };
    el.dispatchEvent(new KeyboardEvent("keydown", enter));
    el.dispatchEvent(new KeyboardEvent("keyup", enter));
    const form = (el as HTMLInputElement).form;
    form?.requestSubmit ? form.requestSubmit() : form?.submit();
  }
}

export async function synthHover(el: Element) {
  await scrollIntoViewIfNeeded(el);
  for (const t of ["pointerover", "pointerenter", "mouseover", "mouseenter", "pointermove", "mousemove"]) mouse(el, t);
}

export async function synthDrag(src: Element, dst: Element) {
  await scrollIntoViewIfNeeded(src);
  const dt = new DataTransfer();
  const fire = (el: Element, type: string) => {
    const { x, y } = center(el);
    el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, dataTransfer: dt }));
  };
  mouse(src, "pointerdown");
  mouse(src, "mousedown");
  fire(src, "dragstart");
  fire(src, "drag");
  fire(dst, "dragenter");
  fire(dst, "dragover");
  mouse(dst, "pointermove");
  mouse(dst, "mousemove");
  fire(dst, "drop");
  fire(src, "dragend");
  mouse(dst, "pointerup");
  mouse(dst, "mouseup");
}

export async function doScroll(doc: Document, refs: RefRegistry, o: ScrollOptions) {
  const behavior = (o.behavior ?? "instant") as ScrollBehavior;
  const win = doc.defaultView!;
  if (o.target) {
    const el = resolveTarget(doc, refs, o.target);
    if (o.direction || o.x !== undefined || o.y !== undefined) {
      const amt = o.amount ?? 400;
      const d = dirDelta(o.direction, amt);
      el.scrollBy({ left: o.x ?? d.x, top: o.y ?? d.y, behavior });
    } else el.scrollIntoView({ block: "center", behavior });
    return { scrolled: "element" };
  }
  if (o.direction === "top") win.scrollTo({ top: 0, behavior });
  else if (o.direction === "bottom") win.scrollTo({ top: doc.documentElement.scrollHeight, behavior });
  else if (o.direction) {
    const d = dirDelta(o.direction, o.amount ?? win.innerHeight * 0.8);
    win.scrollBy({ left: d.x, top: d.y, behavior });
  } else win.scrollTo({ left: o.x ?? win.scrollX, top: o.y ?? win.scrollY, behavior });
  if (behavior === "smooth") await sleep(450);
  return { scrollX: win.scrollX, scrollY: win.scrollY, scrollHeight: doc.documentElement.scrollHeight };
}

function dirDelta(dir: ScrollOptions["direction"], amt: number) {
  switch (dir) {
    case "up":
      return { x: 0, y: -amt };
    case "left":
      return { x: -amt, y: 0 };
    case "right":
      return { x: amt, y: 0 };
    default:
      return { x: 0, y: amt };
  }
}

/** Neon overlay boxes + ref labels for annotated screenshots. */
export function annotate(doc: Document, refs: RefRegistry, refList: string[]) {
  clearAnnotations(doc);
  const layer = doc.createElement("div");
  layer.id = "__pandaforge_overlay";
  layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483647;";
  const colors = ["#ff2bd6", "#00f0ff", "#b14bff", "#ff3860"];
  const out: { ref: string; label: string; box: Rect }[] = [];
  refList.forEach((ref, i) => {
    const el = refs.resolve(ref);
    if (!el || !isVisible(el)) return;
    const r = rectOf(el);
    if (r.width < 2 || r.height < 2 || r.y > (doc.defaultView?.innerHeight ?? 1e5) || r.y + r.height < 0) return;
    const c = colors[i % colors.length];
    const box = doc.createElement("div");
    box.style.cssText = `position:fixed;left:${r.x}px;top:${r.y}px;width:${r.width}px;height:${r.height}px;border:2px solid ${c};box-shadow:0 0 8px ${c};border-radius:3px;`;
    const tag = doc.createElement("span");
    tag.textContent = ref;
    tag.style.cssText = `position:absolute;left:-2px;top:-16px;font:bold 11px/14px monospace;color:#0a0010;background:${c};padding:0 4px;border-radius:3px;white-space:nowrap;`;
    box.appendChild(tag);
    layer.appendChild(box);
    out.push({ ref, label: nameOf(el).slice(0, 60), box: r });
  });
  (doc.body ?? doc.documentElement).appendChild(layer);
  return out;
}

export function clearAnnotations(doc: Document) {
  doc.getElementById("__pandaforge_overlay")?.remove();
}
