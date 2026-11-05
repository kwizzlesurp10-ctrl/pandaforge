# PandaForge examples

| file | what |
| --- | --- |
| `claude_desktop_config.json` | Claude Desktop: stdio MCP server (launch mode, headed) |
| `cursor/mcp.json` | Cursor: copy to `.cursor/mcp.json` — stdio (extension mode) or HTTP |
| `node-ws-agent.mjs` | Raw WebSocket protocol: snapshot → type → self-healing click → drag → markdown → HAR |
| `mcp-http-client.mjs` | MCP Streamable HTTP client: list tools, screencast → MP4 |
| `python_agent.py` | Zero-dependency Python over the HTTP API |
| `claude-tool-loop.mjs` | Anthropic Messages API tool loop over the MCP tools |
| `claude-agent-sdk.mjs` | Claude Agent SDK with PandaForge as an HTTP MCP server |
| `fixtures/playground.html` | Test page (forms, re-render, drag/drop, table, code) |

Start a bridge first: `npm run build && npm run dev:bridge` (from the repo root).
