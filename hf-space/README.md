---
title: PandaForge
emoji: 🐼
colorFrom: pink
colorTo: purple
sdk: docker
app_port: 7860
pinned: false
license: mit
short_description: Gore-neon panda necromancer — headless browser for agents
---

# 🐼 PandaForge on Hugging Face Spaces

Headless Playwright Chromium behind a Gradio UI + API:

| endpoint | what |
| --- | --- |
| `/snapshot` | ARIA snapshot (YAML) of a URL |
| `/markdown` | Readability → Markdown (tables/code kept) |
| `/screenshot` | viewport or full-page PNG |

```python
from gradio_client import Client
c = Client("YOUR_HF_USER/pandaforge")
print(c.predict("https://example.com", api_name="/snapshot"))
```

Set `GRADIO_MCP_SERVER=1` (and add `gradio[mcp]` to requirements) to expose these as MCP tools at `/gradio_api/mcp/sse`.

Private/loopback targets are refused (SSRF guard) unless `PANDAFORGE_ALLOW_PRIVATE=1`.

> Want the full 15-tool bridge (click/type/record/HAR) on a Space? Deploy the repo-root `Dockerfile` as a Docker Space instead
> and set `PANDAFORGE_TOKEN` as a Space secret — see the main README.
