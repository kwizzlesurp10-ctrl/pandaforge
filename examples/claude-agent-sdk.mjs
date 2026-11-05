#!/usr/bin/env node
/**
 * Claude Agent SDK with PandaForge as an MCP server (HTTP). The SDK runs the agent loop for you.
 *   cd examples && npm install
 *   ANTHROPIC_API_KEY=... node claude-agent-sdk.mjs "Screenshot example.com annotated and list the refs"
 */
import { query } from "@anthropic-ai/claude-agent-sdk";

const prompt = process.argv.slice(2).join(" ") || "Use pandaforge to open https://example.com, take an annotated screenshot, and tell me which refs are clickable.";
const token = process.env.PANDAFORGE_TOKEN;

for await (const msg of query({
  prompt,
  options: {
    mcpServers: {
      pandaforge: {
        type: "http",
        url: process.env.PANDAFORGE_MCP_URL ?? "http://localhost:8787/mcp",
        ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
      },
    },
    allowedTools: ["mcp__pandaforge__*"],
    maxTurns: 20,
  },
})) {
  if (msg.type === "assistant") {
    for (const b of msg.message.content) {
      if (b.type === "text") console.log(`🐼 ${b.text}`);
      if (b.type === "tool_use") console.log(`  ⚙ ${b.name} ${JSON.stringify(b.input)}`);
    }
  } else if (msg.type === "result") {
    console.log(`\n✔ done (${msg.subtype}) · turns=${msg.num_turns}`);
  }
}
