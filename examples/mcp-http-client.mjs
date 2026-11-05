#!/usr/bin/env node
/**
 * Minimal MCP client over Streamable HTTP — lists PandaForge tools and runs a mini session incl. a screencast → MP4.
 *   PANDAFORGE_MCP_URL=http://localhost:8787/mcp PANDAFORGE_TOKEN=... node examples/mcp-http-client.mjs
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const url = new URL(process.env.PANDAFORGE_MCP_URL ?? "http://localhost:8787/mcp");
const token = process.env.PANDAFORGE_TOKEN;
const transport = new StreamableHTTPClientTransport(url, {
  requestInit: token ? { headers: { authorization: `Bearer ${token}` } } : undefined,
});
const client = new Client({ name: "pandaforge-example", version: "0.1.0" });
await client.connect(transport);

const { tools } = await client.listTools();
console.log(`🧰 ${tools.length} tools: ${tools.map((t) => t.name).join(", ")}`);

const call = async (name, args = {}) => {
  const r = await client.callTool({ name, arguments: args });
  if (r.isError) throw new Error(r.content?.[0]?.text);
  return r.content;
};
const text = (c) => c.filter((x) => x.type === "text").map((x) => x.text).join("\n");

console.log(text(await call("navigate", { url: process.argv[2] ?? "https://example.com" })));
console.log(text(await call("record_start", { mode: "screencast" })));
console.log(text(await call("snapshot", { interactiveOnly: true })));
await call("scroll", { direction: "down", behavior: "smooth" });
await call("hover", { role: "link" }).catch(() => {});
await new Promise((r) => setTimeout(r, 1200));
const shot = await call("screenshot", { kind: "viewport" });
console.log(`📸 image content: ${shot[0].mimeType}, ${shot[0].data.length} b64 chars`);
console.log("🎬", text(await call("record_stop")));
await client.close();
