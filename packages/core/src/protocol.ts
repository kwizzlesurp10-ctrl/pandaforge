/**
 * PandaForge wire protocol — shared by the extension, the bridge, the MCP
 * server, the dashboard and example agents. Everything is plain JSON.
 */

/** How an action picks its victim. Any combination; first match wins in this order: ref → selector → role(+name) → text. */
export interface Target {
  ref?: string; // "@e12"
  selector?: string; // CSS selector
  role?: string; // ARIA role, e.g. "button"
  name?: string; // accessible name used with role
  text?: string; // visible text (substring, case-insensitive)
  exact?: boolean; // exact text/name match
}

export interface SnapshotOptions {
  /** Only include interactive elements (buttons, links, inputs…). */
  interactiveOnly?: boolean;
  /** Max nodes to emit before truncation. */
  maxNodes?: number;
  /** Include offscreen elements. Default true. */
  includeHidden?: boolean;
  /** CSS selector to scope the snapshot. */
  root?: string;
}

export interface SnapshotNode {
  ref?: string;
  role: string;
  name?: string;
  tag: string;
  value?: string;
  checked?: boolean;
  disabled?: boolean;
  href?: string;
  level?: number;
  children?: SnapshotNode[];
}

export interface SnapshotResult {
  url: string;
  title: string;
  /** YAML-ish indented outline, LLM-friendly. */
  text: string;
  tree: SnapshotNode;
  refCount: number;
  truncated: boolean;
}

export interface MarkdownOptions {
  /** "article" = Readability main content; "page" = whole body; or a CSS selector via `selector`. */
  mode?: "article" | "page";
  selector?: string;
  /** Approx max chars per semantic chunk. */
  chunkSize?: number;
}

export interface MarkdownChunk {
  id: string;
  heading: string;
  path: string[];
  text: string;
  chars: number;
}

export interface MarkdownResult {
  url: string;
  title: string;
  byline?: string | null;
  markdown: string;
  chunks: MarkdownChunk[];
}

export type ScrollOptions = {
  target?: Target;
  x?: number;
  y?: number;
  /** "up" | "down" | "top" | "bottom" shorthand */
  direction?: "up" | "down" | "left" | "right" | "top" | "bottom";
  amount?: number;
  behavior?: "smooth" | "instant";
};

export interface ScreenshotOptions {
  kind?: "viewport" | "fullPage" | "element" | "annotated";
  target?: Target;
  format?: "png" | "jpeg";
  quality?: number;
}

export interface ScreenshotResult {
  mime: string;
  base64: string;
  width?: number;
  height?: number;
  annotations?: { ref: string; label: string; box: Rect }[];
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ConsoleEntry {
  ts: number;
  level: "log" | "info" | "warn" | "error" | "debug" | "exception";
  text: string;
  url?: string;
  source: "cdp" | "page-hook" | "playwright";
}

export interface NetworkEntry {
  id: string;
  ts: number;
  method: string;
  url: string;
  type?: string;
  status?: number;
  statusText?: string;
  requestHeaders?: Record<string, string>;
  responseHeaders?: Record<string, string>;
  requestBody?: string;
  mimeType?: string;
  encodedDataLength?: number;
  durationMs?: number;
  failed?: string;
  source: "cdp" | "page-hook" | "playwright";
}

export interface TabInfo {
  id: string | number;
  url: string;
  title: string;
  active: boolean;
}

/** Every command the bridge understands — same names as the MCP tools. */
export const COMMANDS = [
  "snapshot",
  "markdown",
  "screenshot",
  "click",
  "type",
  "scroll",
  "hover",
  "drag",
  "console_logs",
  "network_log",
  "har_export",
  "record_start",
  "record_stop",
  "navigate",
  "tabs",
] as const;
export type CommandName = (typeof COMMANDS)[number];

export interface CommandArgs {
  snapshot: SnapshotOptions;
  markdown: MarkdownOptions;
  screenshot: ScreenshotOptions;
  click: Target & { button?: "left" | "right" | "middle"; clickCount?: number; trusted?: boolean };
  type: Target & { text: string; delayMs?: number; clear?: boolean; submit?: boolean };
  scroll: ScrollOptions;
  hover: Target;
  drag: { from: Target; to: Target };
  console_logs: { limit?: number; level?: string; clear?: boolean };
  network_log: { limit?: number; filter?: string; clear?: boolean };
  har_export: Record<string, never> | { filter?: string };
  record_start: { mode?: "screencast" | "video"; fps?: number; quality?: number };
  record_stop: Record<string, never>;
  navigate: { url: string; waitUntil?: "load" | "domcontentloaded" | "networkidle" };
  tabs: { action?: "list" | "new" | "switch" | "close"; id?: string | number; url?: string };
}

export interface RecordResult {
  path?: string;
  mime?: string;
  frames?: number;
  durationMs?: number;
  base64?: string;
  note?: string;
}

/** Envelopes on the WebSocket. */
export interface RequestMsg<C extends CommandName = CommandName> {
  kind: "request";
  id: string;
  cmd: C;
  args: CommandArgs[C];
  tabId?: number;
}
export interface ResponseMsg {
  kind: "response";
  id: string;
  ok: boolean;
  result?: unknown;
  error?: string;
}
export interface EventMsg {
  kind: "event";
  topic: "console" | "network" | "frame" | "log" | "record-chunk" | "status";
  data: unknown;
}
export interface HelloMsg {
  kind: "hello";
  role: "extension" | "client";
  version: string;
  agent?: string;
}
export interface SubscribeMsg {
  kind: "subscribe";
  topics: EventMsg["topic"][];
}
export type WireMsg = RequestMsg | ResponseMsg | EventMsg | HelloMsg | SubscribeMsg | { kind: "ping" } | { kind: "pong" };

export const PROTOCOL_VERSION = "1";

let counter = 0;
export function newId(prefix = "pf"): string {
  counter = (counter + 1) % 1e9;
  return `${prefix}_${Date.now().toString(36)}_${counter.toString(36)}`;
}
