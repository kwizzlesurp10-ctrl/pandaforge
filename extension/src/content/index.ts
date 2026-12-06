/**
 * Isolated-world content script: the in-page brain. Answers ops from the
 * background worker and relays page-world console/network hooks.
 */
import { createPageAgent, type PageAgent } from "@pandaforge/core/agent";
import { createAgentFeedback, type FeedbackMessage } from "@pandaforge/core/feedback";
import { PAGEHOOK_CHANNEL } from "@pandaforge/core/pagehook";

declare global {
  interface Window {
    __pandaforgeContent?: PageAgent;
  }
}

const FEEDBACK_OPS = new Set(["click", "type", "scroll", "hover", "drag", "snapshot", "markdown"]);

if (!window.__pandaforgeContent) {
  const agent = createPageAgent(document);
  window.__pandaforgeContent = agent;

  let feedbackEnabled = true;
  const feedback = createAgentFeedback(document, {
    enabled: () => feedbackEnabled,
    resolveRef: (ref) => agent.elementForRef(ref),
  });

  void chrome.storage.local.get("settings", (s: { settings?: { showAgentFeedback?: boolean } }) => {
    feedbackEnabled = s.settings?.showAgentFeedback !== false;
    feedback.setEnabled(feedbackEnabled);
  });
  chrome.storage.onChanged.addListener((chg, area) => {
    if (area !== "local" || !chg.settings?.newValue) return;
    const next = chg.settings.newValue as { showAgentFeedback?: boolean };
    feedbackEnabled = next.showAgentFeedback !== false;
    feedback.setEnabled(feedbackEnabled);
  });

  type Op = keyof PageAgent | "ping";
  chrome.runtime.onMessage.addListener((msg: { pf?: boolean; pfFeedback?: boolean; op?: Op; args?: unknown; kind?: string; enabled?: boolean; x?: number; y?: number; ref?: string }, _sender, sendResponse) => {
    if (msg?.pfFeedback && msg.kind) {
      const payload = msg as FeedbackMessage & { pfFeedback?: boolean };
      feedback.handle(payload);
      return false;
    }
    if (!msg?.pf) return false;
    (async () => {
      try {
        if (msg.op === "ping") return sendResponse({ ok: true, result: "pong" });
        const fn = (agent as Record<string, unknown>)[msg.op as string];
        if (typeof fn !== "function") throw new Error(`unknown op ${String(msg.op)}`);
        const result = await (fn as (a?: unknown) => Promise<unknown>).call(agent, msg.args);
        if (msg.op && FEEDBACK_OPS.has(msg.op)) feedback.bumpActivity();
        if (msg.op === "click" && result && typeof result === "object" && "clicked" in result) {
          const clicked = (result as { clicked: string }).clicked;
          feedback.handle({ kind: "click", ref: clicked });
        }
        sendResponse({ ok: true, result });
      } catch (e: unknown) {
        const err = e as { message?: string };
        sendResponse({ ok: false, error: err?.message ?? String(e) });
      }
    })();
    return true; // async response
  });

  window.addEventListener("message", (ev) => {
    if (ev.source !== window || ev.data?.channel !== PAGEHOOK_CHANNEL) return;
    chrome.runtime.sendMessage({ pfHook: true, kind: ev.data.kind, data: ev.data.data }).catch(() => {});
  });
}
