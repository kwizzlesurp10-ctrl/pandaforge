#!/usr/bin/env node
/**
 * Anthropic Messages API ⇄ PandaForge MCP tool loop.
 * Connects to the bridge's MCP endpoint, hands Claude the 15 tools, executes tool_use blocks until done.
 *   cd examples && npm install
 *   ANTHROPIC_API_KEY=... PANDAFORGE_MCP_URL=http://localhost:8787/mcp node claude-tool-loop.mjs "Find the IANA link on example.com and summarize where it goes"
 */
import Anthropic from "@anthropic-ai/sdk";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const task = process.argv.slice(2).join(" ") || "Open https://example.com, take a snapshot, follow the only link, and give me a 3-bullet markdown summary of the destination page.";
const model = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-5";
const token = process.env.PANDAFORGE_TOKEN;

const mcp = new Client({ name: "pandaforge-claude-loop", version: "0.1.0" });
await mcp.connect(
  new StreamableHTTPClientTransport(new URL(process.env.PANDAFORGE_MCP_URL ?? "http://localhost:8787/mcp"), {
    requestInit: token ? { headers: { authorization: `Bearer ${token}` } } : undefined,
  }),
);
const { tools } = await mcp.listTools();
const anthropic = new Anthropic();
const messages = [{ role: "user", content: task }];
const system = "You control a real Chrome via PandaForge tools. Loop: navigate → snapshot → act by @e refs → verify. Prefer markdown for reading. Be concise.";

for (let turn = 0; turn < 25; turn++) {
  const res = await anthropic.messages.create({
    model,
    max_tokens: 2048,
    system,
    tools: tools.map((t) => ({ name: t.name, description: t.description ?? "", input_schema: t.inputSchema })),
    messages,
  });
  messages.push({ role: "assistant", content: res.content });
  for (const b of res.content) if (b.type === "text") console.log(`\n🐼 ${b.text}`);
  const uses = res.content.filter((b) => b.type === "tool_use");
  if (res.stop_reason !== "tool_use" || !uses.length) break;
  const results = [];
  for (const u of uses) {
    console.log(`  ⚙ ${u.name} ${JSON.stringify(u.input)}`);
    const r = await mcp.callTool({ name: u.name, arguments: u.input });
    results.push({
      type: "tool_result",
      tool_use_id: u.id,
      is_error: !!r.isError,
      content: r.content.map((c) =>
        c.type === "image" ? { type: "image", source: { type: "base64", media_type: c.mimeType, data: c.data } } : { type: "text", text: String(c.text ?? "").slice(0, 30000) },
      ),
    });
  }
  messages.push({ role: "user", content: results });
}
await mcp.close();
