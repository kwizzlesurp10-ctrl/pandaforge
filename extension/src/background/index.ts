/**
 * 🐼 PandaForge service worker — the necromancer's heart.
 * Wires: bridge WS client, CDP listeners, UI ports, page hooks, recorder, tab-following.
 */
import "./activity";
import { releaseAllTabMarks } from "./tabMarking";
import { connect, disconnect } from "./bridge";
import { installCdpListeners, attach } from "./cdp";
import { execute, handleRecorderMessage, recordStart, recordStop, targetTab } from "./commands";
import { addUiPort, getSettings, log, pushConsole, pushStatus, saveSettings, status, statusSnapshot, upsertNetwork, uiLog } from "./state";

installCdpListeners();

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch(() => {});
  log("info", "🐼 PandaForge awakened from the neon grave");
});

chrome.runtime.onConnect.addListener((port) => {
  if (port.name === "pf-ui") {
    addUiPort(port);
    port.postMessage({ type: "status", status: statusSnapshot() });
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // page-world hook relay (extension-only mode)
  if (msg?.pfHook && sender.tab?.id !== undefined) {
    const tabId = sender.tab.id;
    if (status.attached.has(tabId)) return false; // CDP already captures richer data
    if (msg.kind === "console") pushConsole(tabId, msg.data);
    else if (msg.kind === "network") upsertNetwork(tabId, msg.data.id, msg.data);
    return false;
  }
  if (msg?.target === "background") {
    handleRecorderMessage(msg);
    return false;
  }
  if (msg?.pfUi) {
    (async () => {
      try {
        switch (msg.pfUi) {
          case "exec":
            return sendResponse({ ok: true, result: await execute(msg.cmd, msg.args ?? {}, msg.tabId) });
          case "settings:get":
            return sendResponse({ ok: true, result: await getSettings() });
          case "settings:set": {
            const s = await saveSettings(msg.patch ?? {});
            if (msg.patch?.showAgentFeedback === false) await releaseAllTabMarks();
            if (msg.patch?.bridgeUrl || msg.patch?.token) {
              disconnect();
              setTimeout(connect, 200);
            }
            return sendResponse({ ok: true, result: s });
          }
          case "connect":
            await connect();
            return sendResponse({ ok: true });
          case "disconnect":
            disconnect();
            return sendResponse({ ok: true });
          case "status":
            return sendResponse({ ok: true, result: statusSnapshot() });
          case "logs":
            return sendResponse({ ok: true, result: uiLog.slice(-300) });
          case "openPanel": {
            const tab = await targetTab();
            await chrome.sidePanel.open({ tabId: tab.id!, windowId: tab.windowId });
            return sendResponse({ ok: true });
          }
          default:
            return sendResponse({ ok: false, error: `unknown ui op ${msg.pfUi}` });
        }
      } catch (e: any) {
        log("error", e?.message ?? String(e));
        sendResponse({ ok: false, error: e?.message ?? String(e) });
      }
    })();
    return true;
  }
  return false;
});

// keyboard shortcut: toggle recording (a user gesture → tabCapture allowed)
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "toggle-record") return;
  try {
    if (status.recording) await recordStop({ download: true });
    else await recordStart(await targetTab(), { mode: "video" });
  } catch (e: any) {
    log("error", e.message);
  }
});

// auto-follow tabs spawned by the target tab (popups / target=_blank)
chrome.tabs.onCreated.addListener(async (tab) => {
  const s = await getSettings();
  if (!s.followNewTabs || tab.id === undefined || tab.openerTabId === undefined) return;
  const current = status.targetTabId ?? (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id;
  if (tab.openerTabId !== current) return;
  status.targetTabId = tab.id;
  log("info", `👣 following new tab ${tab.id} (opened by ${tab.openerTabId})`);
  if (status.attached.has(tab.openerTabId) || s.autoAttachDebugger) attach(tab.id).catch(() => {});
  pushStatus();
});
chrome.tabs.onRemoved.addListener((tabId) => {
  status.attached.delete(tabId);
  if (status.targetTabId === tabId) status.targetTabId = undefined;
});

// keep reconnecting even after the worker is evicted
chrome.alarms.create("pf-keepalive", { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener(async (a) => {
  if (a.name === "pf-keepalive" && (await getSettings()).autoConnect) connect();
});

chrome.runtime.onSuspend.addListener(() => {
  void releaseAllTabMarks();
});

getSettings().then((s) => { if (s.autoConnect) void connect(); });

// expose for debugging in the SW console
(globalThis as any).pandaforge = { execute, connect, disconnect, status };
