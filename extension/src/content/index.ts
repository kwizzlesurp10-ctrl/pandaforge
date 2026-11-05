/**
 * Isolated-world content script: the in-page brain. Answers ops from the
 * background worker and relays page-world console/network hooks.
 */
import { createPageAgent, type PageAgent } from "@pandaforge/core/agent";
import { PAGEHOOK_CHANNEL } from "@pandaforge/core/pagehook";

declare global {
  interface Window {
    __pandaforgeContent?: PageAgent;
  }
}

if (!window.__pandaforgeContent) {
  const agent = createPageAgent(document);
  window.__pandaforgeContent = agent;

  type Op = keyof PageAgent | "ping";
  chrome.runtime.onMessage.addListener((msg: { pf?: boolean; op: Op; args?: any }, _sender, sendResponse) => {
    if (!msg?.pf) return false;
    (async () => {
      try {
        if (msg.op === "ping") return sendResponse({ ok: true, result: "pong" });
        const fn = (agent as any)[msg.op];
        if (typeof fn !== "function") throw new Error(`unknown op ${String(msg.op)}`);
        const result = await fn(msg.args);
        sendResponse({ ok: true, result });
      } catch (e: any) {
        sendResponse({ ok: false, error: e?.message ?? String(e) });
      }
    })();
    return true; // async response
  });

  window.addEventListener("message", (ev) => {
    if (ev.source !== window || ev.data?.channel !== PAGEHOOK_CHANNEL) return;
    chrome.runtime.sendMessage({ pfHook: true, kind: ev.data.kind, data: ev.data.data }).catch(() => {});
  });
}
