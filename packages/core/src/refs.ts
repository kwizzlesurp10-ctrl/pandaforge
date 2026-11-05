import { nameOf, roleOf } from "./aria";

/**
 * Self-healing element references.
 *
 * Every ref (@e1, @e2…) stores several independent locator strategies. When
 * the WeakRef dies or the node is detached (SPA re-render, virtual DOM churn),
 * we re-resolve by trying exact strategies first, then fall back to a fuzzy
 * score across all candidates with the same tag/role.
 */
export interface Locator {
  id?: string;
  testId?: string;
  role: string;
  name: string;
  text: string;
  tag: string;
  css: string;
  attrs: Record<string, string>;
  /** Index among siblings matching role+name — tie breaker. */
  nth: number;
}

interface RefRecord {
  ref: string;
  el: WeakRef<Element>;
  loc: Locator;
  healed: number;
}

const STABLE_ATTRS = ["name", "type", "placeholder", "href", "aria-label", "title", "alt", "for", "value"];

export function cssPath(el: Element): string {
  const parts: string[] = [];
  let cur: Element | null = el;
  while (cur && cur.nodeType === 1 && parts.length < 8) {
    let part = cur.tagName.toLowerCase();
    if (cur.id && /^[A-Za-z][\w-]*$/.test(cur.id)) {
      parts.unshift(`${part}#${cur.id}`);
      break;
    }
    const parent: Element | null = cur.parentElement;
    if (parent) {
      const same = Array.from(parent.children).filter((c) => c.tagName === cur!.tagName);
      if (same.length > 1) part += `:nth-of-type(${same.indexOf(cur) + 1})`;
    }
    parts.unshift(part);
    cur = parent;
  }
  return parts.join(" > ");
}

export function buildLocator(el: Element): Locator {
  const role = roleOf(el);
  const name = nameOf(el);
  const attrs: Record<string, string> = {};
  for (const a of STABLE_ATTRS) {
    const v = el.getAttribute(a);
    if (v) attrs[a] = v.slice(0, 200);
  }
  const doc = el.ownerDocument;
  const siblings = Array.from(doc.querySelectorAll(el.tagName)).filter((c) => roleOf(c) === role && nameOf(c) === name);
  return {
    id: el.id || undefined,
    testId: el.getAttribute("data-testid") ?? el.getAttribute("data-test") ?? el.getAttribute("data-cy") ?? undefined,
    role,
    name,
    text: ((el as HTMLElement).innerText ?? el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 160),
    tag: el.tagName.toLowerCase(),
    css: cssPath(el),
    attrs,
    nth: Math.max(0, siblings.indexOf(el)),
  };
}

/** Normalized similarity in [0,1] using token Jaccard + prefix bonus (cheap, dependency-free). */
export function similarity(a: string, b: string): number {
  if (!a && !b) return 1;
  if (!a || !b) return 0;
  a = a.toLowerCase();
  b = b.toLowerCase();
  if (a === b) return 1;
  const ta = new Set(a.split(/\W+/).filter(Boolean));
  const tb = new Set(b.split(/\W+/).filter(Boolean));
  let inter = 0;
  ta.forEach((t) => tb.has(t) && inter++);
  const jac = inter / Math.max(1, ta.size + tb.size - inter);
  const contains = a.includes(b) || b.includes(a) ? 0.3 : 0;
  return Math.min(1, jac + contains);
}

function scoreCandidate(c: Element, loc: Locator): number {
  let s = 0;
  if (loc.id && c.id === loc.id) s += 5;
  if (loc.testId && (c.getAttribute("data-testid") ?? c.getAttribute("data-test") ?? c.getAttribute("data-cy")) === loc.testId) s += 5;
  if (roleOf(c) === loc.role) s += 1.5;
  s += 3 * similarity(nameOf(c), loc.name);
  s += 1.5 * similarity(((c as HTMLElement).innerText ?? c.textContent ?? "").slice(0, 160), loc.text);
  for (const [k, v] of Object.entries(loc.attrs)) if (c.getAttribute(k) === v) s += 0.75;
  if (cssPath(c) === loc.css) s += 2;
  return s;
}

export class RefRegistry {
  private byRef = new Map<string, RefRecord>();
  private byEl = new WeakMap<Element, string>();
  private seq = 0;

  constructor(private doc: Document) {}

  /** Get (or mint) the ref for an element. Stable across snapshots while the node lives. */
  refFor(el: Element): string {
    const existing = this.byEl.get(el);
    if (existing && this.byRef.get(existing)?.el.deref() === el) {
      this.byRef.get(existing)!.loc = buildLocator(el);
      return existing;
    }
    const ref = `@e${++this.seq}`;
    this.byRef.set(ref, { ref, el: new WeakRef(el), loc: buildLocator(el), healed: 0 });
    this.byEl.set(el, ref);
    return ref;
  }

  locator(ref: string): Locator | undefined {
    return this.byRef.get(normalizeRef(ref))?.loc;
  }

  get size() {
    return this.byRef.size;
  }

  /** Resolve a ref; heal it if the original node is gone. */
  resolve(refIn: string): Element | null {
    const ref = normalizeRef(refIn);
    const rec = this.byRef.get(ref);
    if (!rec) return null;
    const live = rec.el.deref();
    if (live && live.isConnected) return live;
    const healed = this.heal(rec.loc);
    if (healed) {
      rec.el = new WeakRef(healed);
      rec.healed++;
      this.byEl.set(healed, ref);
    }
    return healed;
  }

  private heal(loc: Locator): Element | null {
    const d = this.doc;
    // 1. exact, cheap strategies
    if (loc.id) {
      const el = d.getElementById(loc.id);
      if (el && el.tagName.toLowerCase() === loc.tag) return el;
    }
    if (loc.testId) {
      const el = d.querySelector(
        `[data-testid="${CSS.escape(loc.testId)}"],[data-test="${CSS.escape(loc.testId)}"],[data-cy="${CSS.escape(loc.testId)}"]`,
      );
      if (el) return el;
    }
    const sameRoleName = Array.from(d.querySelectorAll(loc.tag)).filter((c) => roleOf(c) === loc.role && nameOf(c) === loc.name);
    if (sameRoleName.length) return sameRoleName[Math.min(loc.nth, sameRoleName.length - 1)];
    try {
      const el = d.querySelector(loc.css);
      if (el && similarity(nameOf(el), loc.name) > 0.5) return el;
    } catch {
      /* stale selector */
    }
    // 2. fuzzy scoring across same-tag candidates
    let best: Element | null = null;
    let bestScore = 0;
    for (const c of Array.from(d.querySelectorAll(loc.tag))) {
      const s = scoreCandidate(c, loc);
      if (s > bestScore) {
        bestScore = s;
        best = c;
      }
    }
    return bestScore >= 3 ? best : null;
  }

  stats() {
    let healed = 0;
    this.byRef.forEach((r) => (healed += r.healed));
    return { refs: this.byRef.size, healed };
  }
}

export function normalizeRef(ref: string): string {
  const r = ref.trim();
  if (r.startsWith("@")) return r;
  if (/^e\d+$/.test(r)) return "@" + r;
  return r;
}
