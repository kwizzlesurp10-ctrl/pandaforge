/**
 * Marks browser tabs PandaForge is driving: title emblem, composited favicon badge,
 * and optional tab group — restored on idle release. Skips tabs the user already grouped.
 */
import { getSettings } from "./state";

const TITLE_PREFIX = "🐼 ";
const TITLE_STORAGE_KEY = "__pandaforge_orig_title";
const GROUP_TITLE = "PandaForge";
const GROUP_COLOR = "purple" as chrome.tabGroups.Color;
type TabMark = {
  originalTitle: string;
  titleMarked: boolean;
  faviconMarked: boolean;
  pfGrouped: boolean;
  originalGroupId: number;
};

const marks = new Map<number, TabMark>();
let pfGroupId: number | undefined;

async function markingEnabled(): Promise<boolean> {
  return (await getSettings()).showAgentFeedback !== false;
}

async function loadBadge16(): Promise<ImageBitmap> {
  const url = chrome.runtime.getURL("icons/icon16.png");
  const blob = await fetch(url).then((r) => r.blob());
  return createImageBitmap(blob);
}

async function compositeFavicon(favUrl: string | undefined, badge: ImageBitmap): Promise<string> {
  const size = 32;
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#07000d";
  ctx.fillRect(0, 0, size, size);
  if (favUrl) {
    try {
      const favBlob = await fetch(favUrl).then((r) => r.blob());
      const favBmp = await createImageBitmap(favBlob);
      ctx.drawImage(favBmp, 0, 0, size, size);
    } catch {
      /* fall through — badge only */
    }
  }
  const badgeSize = 14;
  ctx.drawImage(badge, size - badgeSize + 1, size - badgeSize + 1, badgeSize, badgeSize);
  ctx.strokeStyle = "#00f0ff";
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, size - 1, size - 1);
  const out = await canvas.convertToBlob({ type: "image/png" });
  const buf = new Uint8Array(await out.arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return `data:image/png;base64,${btoa(bin)}`;
}

function injectFavicon(dataUrl: string, storeOrig: boolean): void {
  const FAV_KEY = "__pandaforge_orig_favicon";
  const LINK_KEY = "__pandaforge_favicon_link";
  const links = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel*="icon"]'));
  let link = links[0];
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    document.head.appendChild(link);
  }
  if (storeOrig && !sessionStorage.getItem(FAV_KEY)) {
    const orig = link.href || "";
    sessionStorage.setItem(FAV_KEY, orig);
    sessionStorage.setItem(LINK_KEY, link.id || `pf-${Date.now()}`);
    if (!link.id) link.id = sessionStorage.getItem(LINK_KEY)!;
  }
  link.href = dataUrl;
  link.type = "image/png";
}

function applyTitleMark(prefix: string, storageKey: string) {
  const cur = document.title;
  if (cur.startsWith(prefix)) return;
  if (!sessionStorage.getItem(storageKey)) sessionStorage.setItem(storageKey, cur);
  document.title = prefix + cur;
}

function restoreTitleMark(prefix: string, storageKey: string) {
  const orig = sessionStorage.getItem(storageKey);
  if (orig === null) return;
  const cur = document.title;
  document.title = cur.startsWith(prefix) ? orig : orig;
  sessionStorage.removeItem(storageKey);
}

function restoreFavicon() {
  const FAV_KEY = "__pandaforge_orig_favicon";
  const LINK_KEY = "__pandaforge_favicon_link";
  const orig = sessionStorage.getItem(FAV_KEY);
  if (orig === null) return;
  const linkId = sessionStorage.getItem(LINK_KEY);
  const byId = linkId ? document.getElementById(linkId) : null;
  const link: HTMLLinkElement | null =
    (byId instanceof HTMLLinkElement ? byId : null) ?? document.querySelector<HTMLLinkElement>('link[rel*="icon"]');
  if (link) {
    if (orig) link.href = orig;
    else link.remove();
  }
  sessionStorage.removeItem(FAV_KEY);
  sessionStorage.removeItem(LINK_KEY);
}

async function applyFaviconBadge(tabId: number, dataUrl: string) {
  await chrome.scripting
    .executeScript({
      target: { tabId },
      world: "MAIN",
      func: injectFavicon,
      args: [dataUrl, true],
    })
    .catch(() => {});
}

async function clearFaviconBadge(tabId: number) {
  await chrome.scripting
    .executeScript({
      target: { tabId },
      world: "MAIN",
      func: restoreFavicon,
    })
    .catch(() => {});
}

async function ensurePfGroup(): Promise<number> {
  if (pfGroupId !== undefined) {
    try {
      await chrome.tabGroups.get(pfGroupId);
      return pfGroupId;
    } catch {
      pfGroupId = undefined;
    }
  }
  return -1;
}

async function addToPfGroup(tabId: number): Promise<boolean> {
  const tab = await chrome.tabs.get(tabId);
  if (tab.groupId !== undefined && tab.groupId !== -1) return false;
  let gid = await ensurePfGroup();
  if (gid === -1) {
    gid = await chrome.tabs.group({ tabIds: tabId });
    pfGroupId = gid;
    await chrome.tabGroups.update(gid, { title: GROUP_TITLE, color: GROUP_COLOR });
  } else {
    await chrome.tabs.group({ tabIds: tabId, groupId: gid });
  }
  return true;
}

async function applyTitle(tabId: number, mark: TabMark) {
  await chrome.scripting
    .executeScript({
      target: { tabId },
      world: "MAIN",
      func: applyTitleMark,
      args: [TITLE_PREFIX, TITLE_STORAGE_KEY],
    })
    .catch(() => {});
  mark.titleMarked = true;
}

async function restoreTitle(tabId: number, mark: TabMark) {
  if (!mark.titleMarked) return;
  await chrome.scripting
    .executeScript({
      target: { tabId },
      world: "MAIN",
      func: restoreTitleMark,
      args: [TITLE_PREFIX, TITLE_STORAGE_KEY],
    })
    .catch(() => {});
  mark.titleMarked = false;
}

export async function claimTabMark(tabId: number) {
  if (!(await markingEnabled())) return;
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (!tab) return;
  let mark = marks.get(tabId);
  if (!mark) {
    mark = {
      originalTitle: tab.title ?? "",
      titleMarked: false,
      faviconMarked: false,
      pfGrouped: false,
      originalGroupId: tab.groupId ?? -1,
    };
    marks.set(tabId, mark);
  }
  await applyTitle(tabId, mark);
  if (!mark.faviconMarked) {
    try {
      const badge = await loadBadge16();
      const dataUrl = await compositeFavicon(tab.favIconUrl, badge);
      await applyFaviconBadge(tabId, dataUrl);
      mark.faviconMarked = true;
    } catch {
      /* restricted pages — title/group still apply */
    }
  }
  if (!mark.pfGrouped && mark.originalGroupId === -1) {
    mark.pfGrouped = await addToPfGroup(tabId);
  }
}

export async function releaseTabMark(tabId: number) {
  const mark = marks.get(tabId);
  if (!mark) return;
  await restoreTitle(tabId, mark);
  if (mark.faviconMarked) await clearFaviconBadge(tabId);
  if (mark.pfGrouped) {
    try {
      await chrome.tabs.ungroup(tabId);
    } catch {
      /* tab may be closed */
    }
    mark.pfGrouped = false;
  }
  marks.delete(tabId);
}

export async function releaseAllTabMarks() {
  await Promise.all([...marks.keys()].map((id) => releaseTabMark(id)));
  pfGroupId = undefined;
}

export function isTabMarked(tabId: number): boolean {
  return marks.has(tabId);
}

export function resetFaviconFlag(tabId: number): void {
  const mark = marks.get(tabId);
  if (mark) mark.faviconMarked = false;
}
