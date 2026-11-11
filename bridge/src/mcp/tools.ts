import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CommandName } from "@pandaforge/core/protocol";
import { z } from "zod";
import type { Driver } from "../drivers/types";

const target = {
  ref: z.string().optional().describe('Element ref from a snapshot, e.g. "@e12" (self-healing)'),
  selector: z.string().optional().describe("CSS selector"),
  role: z.string().optional().describe('ARIA role, e.g. "button", "link", "textbox"'),
  name: z.string().optional().describe("Accessible name to match together with role"),
  text: z.string().optional().describe("Visible text (substring, case-insensitive)"),
  exact: z.boolean().optional().describe("Require exact text/name match"),
};
const targetObj = z.object(target);

type Content = { type: "text"; text: string } | { type: "image"; data: string; mimeType: string };
const text = (t: string): Content => ({ type: "text", text: t });
const json = (v: unknown) => text(JSON.stringify(v, null, 2));

export interface McpOptions {
  /** Serverless bridge: every tool call gets a fresh browser, so page tools accept `url` (opened first) and `batch` exists. */
  stateless?: boolean;
}

const STATELESS_HINT =
  "This bridge is SERVERLESS: every tool call starts a fresh browser (no tabs, cookies or refs carry over between calls). Pass `url` to snapshot/markdown/screenshot/click/… to open the page first, or use the `batch` tool for multi-step flows (navigate → snapshot → click @eN → markdown) in one call.";

export function createMcpServer(driver: Driver, opts: McpOptions = {}): McpServer {
  const server = new McpServer(
    { name: "pandaforge", version: "0.1.0" },
    {
      instructions:
        "PandaForge drives a real Chrome. Typical loop: navigate → snapshot (get @e refs) → click/type by ref → snapshot again. Use markdown for reading content, screenshot(kind=annotated) to see refs visually." +
        (opts.stateless ? ` ${STATELESS_HINT}` : ""),
    },
  );
  if (opts.stateless) {
    const register = server.registerTool.bind(server) as (...a: any[]) => any;
    (server as any).registerTool = (name: string, cfg: any, cb: any) =>
      register(name, name === "navigate" || name === "tabs" || name === "batch" ? cfg : { ...cfg, inputSchema: { ...cfg.inputSchema, url: z.string().optional().describe("Serverless bridge: open this URL first (each call starts with a fresh browser)") } }, cb);
  }

  const run = async (cmd: CommandName, args: any): Promise<{ content: Content[]; isError?: boolean }> => {
    try {
      if (opts.stateless && args?.url && cmd !== "navigate") {
        const { url, ...rest } = args;
        await driver.exec("navigate", { url });
        args = rest;
      }
      const res: any = await driver.exec(cmd, args ?? {});
      if (opts.stateless && cmd === "navigate") return { content: [json(res), text(STATELESS_HINT)] };
      if (cmd === "snapshot") return { content: [text(`# ${res.title}\n${res.url}\nrefs: ${res.refCount}${res.truncated ? " (truncated)" : ""}\n\n${res.text}`)] };
      if (cmd === "markdown") {
        const chunks = (res.chunks ?? []).map((c: any) => `${c.id}: ${c.path.join(" › ") || "(intro)"} [${c.chars} chars]`).join("\n");
        return { content: [text(res.markdown), text(`--- semantic chunks ---\n${chunks}`)] };
      }
      if (cmd === "screenshot") {
        const out: Content[] = [{ type: "image", data: res.base64, mimeType: res.mime }];
        if (res.annotations?.length) out.push(text(res.annotations.map((a: any) => `${a.ref}\t${a.label}`).join("\n")));
        return { content: out };
      }
      return { content: [json(res)] };
    } catch (e: any) {
      return { content: [text(`PandaForge error: ${e?.message ?? e}`)], isError: true };
    }
  };

  server.registerTool(
    "snapshot",
    {
      description: "Capture the page as an accessibility-style outline with self-healing element refs (@e1, @e2…). Use refs in click/type/hover/drag.",
      inputSchema: {
        interactiveOnly: z.boolean().optional().describe("Only interactive elements"),
        maxNodes: z.number().int().optional(),
        includeHidden: z.boolean().optional(),
        root: z.string().optional().describe("CSS selector to scope"),
      },
    },
    (a) => run("snapshot", a),
  );
  server.registerTool(
    "markdown",
    {
      description: "Convert the page (Readability article or whole page or a selector) to clean LLM-ready Markdown with tables/code preserved, plus semantic chunks.",
      inputSchema: { mode: z.enum(["article", "page"]).optional(), selector: z.string().optional(), chunkSize: z.number().int().optional() },
    },
    (a) => run("markdown", a),
  );
  server.registerTool(
    "screenshot",
    {
      description: "Screenshot: viewport | fullPage | element (needs target) | annotated (neon boxes labelled with refs).",
      inputSchema: { kind: z.enum(["viewport", "fullPage", "element", "annotated"]).optional(), target: targetObj.optional(), format: z.enum(["png", "jpeg"]).optional(), quality: z.number().int().min(1).max(100).optional() },
    },
    (a) => run("screenshot", a),
  );
  server.registerTool(
    "click",
    {
      description: "Click an element by ref / selector / role+name / text.",
      inputSchema: { ...target, button: z.enum(["left", "right", "middle"]).optional(), clickCount: z.number().int().optional(), trusted: z.boolean().optional().describe("Real input events (default true in launch/attach; CDP in extension)") },
    },
    (a) => run("click", a),
  );
  server.registerTool(
    "type",
    {
      description: "Type text into an element (focuses it first). Supports per-key delay, clear, and submit (Enter).",
      inputSchema: { ...target, text: z.string(), delayMs: z.number().int().optional(), clear: z.boolean().optional(), submit: z.boolean().optional(), trusted: z.boolean().optional() },
    },
    (a) => run("type", a),
  );
  server.registerTool(
    "scroll",
    {
      description: "Scroll the page or an element: direction (up/down/left/right/top/bottom), absolute x/y, or scroll a target into view. behavior smooth|instant.",
      inputSchema: {
        target: targetObj.optional(),
        direction: z.enum(["up", "down", "left", "right", "top", "bottom"]).optional(),
        amount: z.number().optional(),
        x: z.number().optional(),
        y: z.number().optional(),
        behavior: z.enum(["smooth", "instant"]).optional(),
      },
    },
    (a) => run("scroll", a),
  );
  server.registerTool("hover", { description: "Hover an element.", inputSchema: { ...target, trusted: z.boolean().optional() } }, (a) => run("hover", a));
  server.registerTool(
    "drag",
    { description: "Drag one element onto another.", inputSchema: { from: targetObj, to: targetObj } },
    (a) => run("drag", a),
  );
  server.registerTool(
    "console_logs",
    { description: "Read captured console logs/errors/warnings/exceptions.", inputSchema: { limit: z.number().int().optional(), level: z.string().optional(), clear: z.boolean().optional() } },
    (a) => run("console_logs", a),
  );
  server.registerTool(
    "network_log",
    { description: "Read captured network requests (XHR/Fetch/documents…) with status, headers, timing.", inputSchema: { limit: z.number().int().optional(), filter: z.string().optional().describe("URL substring"), clear: z.boolean().optional() } },
    (a) => run("network_log", a),
  );
  server.registerTool(
    "har_export",
    { description: "Export captured network traffic as HAR 1.2 JSON.", inputSchema: { filter: z.string().optional() } },
    (a) => run("har_export", a as any),
  );
  server.registerTool(
    "record_start",
    {
      description: "Start recording. screencast = CDP frames → MP4 via ffmpeg (all modes); video = Playwright recordVideo (launch) or tabCapture WebM (extension).",
      inputSchema: { mode: z.enum(["screencast", "video"]).optional(), fps: z.number().int().optional(), quality: z.number().int().optional() },
    },
    (a) => run("record_start", a),
  );
  server.registerTool("record_stop", { description: "Stop recording; returns the saved file path on the bridge host.", inputSchema: {} }, () => run("record_stop", {}));
  server.registerTool(
    "navigate",
    { description: "Navigate the current tab to a URL.", inputSchema: { url: z.string(), waitUntil: z.enum(["load", "domcontentloaded", "networkidle"]).optional() } },
    (a) => run("navigate", a),
  );
  server.registerTool(
    "tabs",
    {
      description: "List / open / switch / close tabs.",
      inputSchema: { action: z.enum(["list", "new", "switch", "close"]).optional(), id: z.union([z.string(), z.number()]).optional(), url: z.string().optional() },
    },
    (a) => run("tabs", a),
  );
  return server;
}
