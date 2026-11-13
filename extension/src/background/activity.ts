/** Tracks per-tab agent activity, in-page feedback, and tab chrome decorations. */
import { claimTabMark, releaseTabMark, resetFaviconFlag } from "./tabMarking";
import { getSettings } from "./state";

const TAB_COMMANDS = new Set([
  "snapshot",
  "markdown",
  "screenshot",
  "click",
  "type",
  "scroll",
  "hover",
  "drag",
  "navigate",
  "annotate",
]);

const DRIVE_IDLE_MS = 3500;

type FeedbackPayload = { pfFeedback: true; kind: string; x?: number; y?: number; ref?: string; enabled?: boolean };

const drivingUntil = new Map<number, number>();
const reinjectTimers = new Map<number, ReturnType<typeof setTimeout>>();
const releaseTimers = new Map<number, ReturnType<typeof setTimeout>>();

async function enabled(): Promise<boolean> {
  return (await getSettings()).showAgentFeedback !== false;
}

export async function ensureContentScript(tabId: number) {
  try {
    const r = await chrome.tabs.sendMessage(tabId, { pf: true, op: "ping" });
    if (r?.ok) return;
  } catch {
    /* cold inject */
  }
  await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] });
}

async function pushFeedback(tabId: number, msg: FeedbackPayload) {
  if (!(await enabled())) {
    await chrome.tabs.sendMessage(tabId, { pfFeedback: true, kind: "set-enabled", enabled: false }).catch(() => {});
    return;
  }
  try {
    await chrome.tabs.sendMessage(tabId, msg);
  } catch {
    await ensureContentScript(tabId);
    await chrome.tabs.sendMessage(tabId, msg).catch(() => {});
  }
}

function scheduleIdleRelease(tabId: number) {
  const prev = releaseTimers.get(tabId);
  if (prev) clearTimeout(prev);
  releaseTimers.set(
    tabId,
    setTimeout(() => {
      releaseTimers.delete(tabId);
      if ((drivingUntil.get(tabId) ?? 0) <= Date.now()) {
        drivingUntil.delete(tabId);
        void releaseTabMark(tabId);
        void pushFeedback(tabId, { pfFeedback: true, kind: "activity-off" });
      }
    }, DRIVE_IDLE_MS + 100),
  );
}

function bumpDriving(tabId: number) {
  drivingUntil.set(tabId, Date.now() + DRIVE_IDLE_MS);
  void claimTabMark(tabId);
  scheduleIdleRelease(tabId);
}

export function onAgentCommand(tabId: number, cmd: string) {
  if (!TAB_COMMANDS.has(cmd)) return;
  bumpDriving(tabId);
  void pushFeedback(tabId, { pfFeedback: true, kind: "activity" });
}

export function onAgentClick(tabId: number, coords: { x: number; y: number; ref?: string }) {
  bumpDriving(tabId);
  void pushFeedback(tabId, { pfFeedback: true, kind: "click", ...coords });
}

export async function syncFeedbackSettings(tabId: number) {
  const on = await enabled();
  await pushFeedback(tabId, { pfFeedback: true, kind: "set-enabled", enabled: on });
  if (on && (drivingUntil.get(tabId) ?? 0) > Date.now()) {
    await pushFeedback(tabId, { pfFeedback: true, kind: "activity" });
    await claimTabMark(tabId);
  }
}

export function isTabDriving(tabId: number): boolean {
  return (drivingUntil.get(tabId) ?? 0) > Date.now();
}

function scheduleReinject(tabId: number) {
  const prev = reinjectTimers.get(tabId);
  if (prev) clearTimeout(prev);
  reinjectTimers.set(
    tabId,
    setTimeout(() => {
      reinjectTimers.delete(tabId);
      if (isTabDriving(tabId)) void syncFeedbackSettings(tabId);
    }, 120),
  );
}

chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (!isTabDriving(tabId)) return;
  if (info.status === "loading") resetFaviconFlag(tabId);
  if (info.status === "complete") {
    scheduleReinject(tabId);
    void claimTabMark(tabId);
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  drivingUntil.delete(tabId);
  releaseTimers.delete(tabId);
  void releaseTabMark(tabId);
});
