/** In-page visual feedback when PandaForge (not the user) drives the browser. */

export const PF_THEME = {
  pink: "#ff2bd6",
  cyan: "#00f0ff",
  purple: "#b14bff",
  blood: "#c4002f",
  ink: "#e9e3ff",
  bg: "#07000d",
} as const;

export const FEEDBACK_HOST_ID = "__pandaforge_agent_feedback";
const ANNOTATE_OVERLAY_ID = "__pandaforge_overlay";

const IDLE_HIDE_MS = 3200;
const GLOW_FADE_MS = 1000;
const PULSE_CYCLE_MS = 2000;

function pandaSvgMarkup(): string {
  return `<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true" role="img">
    <defs>
      <radialGradient id="pf-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${PF_THEME.cyan}" stop-opacity="0.55"/>
        <stop offset="100%" stop-color="${PF_THEME.purple}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="24" cy="24" r="22" fill="url(#pf-glow)"/>
    <circle cx="24" cy="24" r="19" fill="${PF_THEME.bg}" stroke="${PF_THEME.pink}" stroke-width="1.5"/>
    <ellipse cx="17" cy="20" rx="5.5" ry="6.5" fill="#fff"/>
    <ellipse cx="31" cy="20" rx="5.5" ry="6.5" fill="#fff"/>
    <circle cx="17" cy="21" r="2.4" fill="#12001c"/>
    <circle cx="31" cy="21" r="2.4" fill="#12001c"/>
    <circle cx="17.6" cy="20.2" r="0.9" fill="${PF_THEME.cyan}"/>
    <circle cx="31.6" cy="20.2" r="0.9" fill="${PF_THEME.cyan}"/>
    <ellipse cx="24" cy="29" rx="4" ry="2.5" fill="${PF_THEME.purple}" opacity="0.85"/>
    <path d="M10 14a8 8 0 0 1 14-4M38 14a8 8 0 0 0-14-4" fill="none" stroke="${PF_THEME.pink}" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}

export function isFeedbackNode(el: Element | null): boolean {
  if (!el) return false;
  const id = (el as HTMLElement).id;
  if (id === FEEDBACK_HOST_ID || id === ANNOTATE_OVERLAY_ID) return true;
  return Boolean(el.closest?.(`#${FEEDBACK_HOST_ID}, #${ANNOTATE_OVERLAY_ID}`));
}

/** Pick deepest non-feedback element at viewport coordinates. */
export function elementAtPoint(doc: Document, x: number, y: number): Element | null {
  let el = doc.elementFromPoint(x, y);
  let guard = 0;
  while (el && isFeedbackNode(el) && guard++ < 8) {
    (el as HTMLElement).style.pointerEvents = "none";
    const next = doc.elementFromPoint(x, y);
    (el as HTMLElement).style.pointerEvents = "";
    if (!next || next === el) break;
    el = next;
  }
  return el && !isFeedbackNode(el) ? el : null;
}

export type FeedbackMessage =
  | { kind: "activity" | "activity-off" }
  | { kind: "click"; x?: number; y?: number; ref?: string }
  | { kind: "set-enabled"; enabled: boolean };

export interface AgentFeedback {
  bumpActivity(): void;
  showActivity(): void;
  hideActivity(): void;
  clickGlow(el: Element | null): void;
  clickGlowAt(x: number, y: number): void;
  setEnabled(on: boolean): void;
  handle(msg: FeedbackMessage): void;
  destroy(): void;
}

export interface AgentFeedbackOptions {
  enabled?: () => boolean;
  resolveRef?: (ref: string) => Element | null;
}

export function createAgentFeedback(doc: Document, opts: AgentFeedbackOptions = {}): AgentFeedback {
  const win = doc.defaultView;
  let enabled = true;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;

  const host = doc.createElement("div");
  host.id = FEEDBACK_HOST_ID;
  host.setAttribute("data-pandaforge", "agent-feedback");
  host.style.cssText = "all:initial;position:fixed;inset:0;pointer-events:none;z-index:2147483646;";

  const shadow = host.attachShadow({ mode: "closed" });
  const reducedMotion = () => {
    try {
      return win?.matchMedia("(prefers-reduced-motion: reduce)").matches ?? false;
    } catch {
      return false;
    }
  };

  const style = doc.createElement("style");
  style.textContent = `
    :host { all: initial; }
    .root { position: fixed; inset: 0; pointer-events: none; overflow: hidden; font-family: ui-monospace, monospace; }
    .panda {
      position: fixed; right: 16px; bottom: 16px; width: 52px; height: 52px;
      display: grid; place-items: center; border-radius: 14px;
      background: linear-gradient(145deg, rgba(7,0,13,0.92), rgba(42,0,53,0.88));
      border: 1px solid ${PF_THEME.cyan}88;
      box-shadow: 0 0 18px ${PF_THEME.pink}55, 0 0 28px ${PF_THEME.cyan}33;
      opacity: 0; transform: translateY(6px) scale(0.96);
      transition: opacity 0.45s ease, transform 0.45s ease;
    }
    .panda.on { opacity: 1; transform: translateY(0) scale(1); }
    .panda.pulse { animation: pfPulse ${PULSE_CYCLE_MS}ms ease-in-out infinite; }
    .panda.static { opacity: 0.92; }
    @keyframes pfPulse {
      0%, 100% { opacity: 0.55; filter: drop-shadow(0 0 4px ${PF_THEME.cyan}); }
      50% { opacity: 1; filter: drop-shadow(0 0 10px ${PF_THEME.pink}); }
    }
    .glow {
      position: fixed; box-sizing: border-box; pointer-events: none;
      border: 2px solid ${PF_THEME.cyan};
      border-radius: 6px;
      box-shadow: 0 0 14px ${PF_THEME.cyan}cc, 0 0 26px ${PF_THEME.pink}99, inset 0 0 12px ${PF_THEME.purple}55;
      opacity: 1;
      transition: opacity ${GLOW_FADE_MS}ms ease-out;
    }
    .glow.out { opacity: 0; }
    .glow.reduced { animation: none; opacity: 0.85; }
  `;

  const root = doc.createElement("div");
  root.className = "root";
  const panda = doc.createElement("div");
  panda.className = "panda";
  panda.innerHTML = pandaSvgMarkup();
  root.appendChild(panda);
  shadow.append(style, root);

  function mount() {
    if (!host.isConnected) (doc.body ?? doc.documentElement).appendChild(host);
  }

  function isOn() {
    return enabled && (opts.enabled?.() ?? true);
  }

  function armIdleHide() {
    if (hideTimer) clearTimeout(hideTimer);
    hideTimer = setTimeout(() => hideActivity(), IDLE_HIDE_MS);
  }

  function showActivity() {
    if (!isOn()) return;
    mount();
    panda.classList.add("on");
    panda.classList.toggle("pulse", !reducedMotion());
    panda.classList.toggle("static", reducedMotion());
  }

  function hideActivity() {
    panda.classList.remove("on", "pulse", "static");
  }

  function bumpActivity() {
    if (!isOn()) return;
    showActivity();
    armIdleHide();
  }

  function removeGlow(box: HTMLElement) {
    box.classList.add("out");
    const done = () => box.remove();
    box.addEventListener("transitionend", done, { once: true });
    setTimeout(done, GLOW_FADE_MS + 80);
  }

  function placeGlow(rect: DOMRect) {
    if (!isOn()) return;
    mount();
    const box = doc.createElement("div");
    box.className = reducedMotion() ? "glow reduced" : "glow";
    box.style.left = `${rect.left}px`;
    box.style.top = `${rect.top}px`;
    box.style.width = `${Math.max(rect.width, 4)}px`;
    box.style.height = `${Math.max(rect.height, 4)}px`;
    root.appendChild(box);
    const raf = win?.requestAnimationFrame?.bind(win) ?? ((cb: FrameRequestCallback) => setTimeout(() => cb(0), 0));
    raf(() => removeGlow(box));
  }

  function clickGlow(el: Element | null) {
    if (!el || isFeedbackNode(el)) return;
    bumpActivity();
    placeGlow(el.getBoundingClientRect());
  }

  function clickGlowAt(x: number, y: number) {
    bumpActivity();
    const el = elementAtPoint(doc, x, y);
    if (el) {
      clickGlow(el);
      return;
    }
    if (!isOn()) return;
    mount();
    const pad = 10;
    const fake = new DOMRect(x - pad, y - pad, pad * 2, pad * 2);
    placeGlow(fake);
  }

  function setEnabled(on: boolean) {
    enabled = on;
    if (!on) hideActivity();
  }

  function handle(msg: FeedbackMessage) {
    switch (msg.kind) {
      case "activity":
        bumpActivity();
        break;
      case "activity-off":
        if (hideTimer) clearTimeout(hideTimer);
        hideActivity();
        break;
      case "click":
        if (msg.ref && opts.resolveRef) clickGlow(opts.resolveRef(msg.ref));
        else if (msg.x !== undefined && msg.y !== undefined) clickGlowAt(msg.x, msg.y);
        else bumpActivity();
        break;
      case "set-enabled":
        setEnabled(msg.enabled);
        break;
      default: {
        const _exhaustive: never = msg;
        void _exhaustive;
      }
    }
  }

  function destroy() {
    if (hideTimer) clearTimeout(hideTimer);
    host.remove();
  }

  return { bumpActivity, showActivity, hideActivity, clickGlow, clickGlowAt, setEnabled, handle, destroy };
}
