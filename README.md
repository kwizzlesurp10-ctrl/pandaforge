<div align="center">

# 🐼🩸 PANDAFORGE

**A gore-neon panda necromancer that raises dead DOMs and hands them to your AI agents.**

MV3 Chrome extension · CDP/Playwright bridge · MCP server · WebSocket stream · neon dashboard

</div>

---

> _Rain hammers a Tokyo alley at 3 a.m. Holographic bamboo code drips down the walls. Under a flickering
> kanji sign stands a war-scarred panda — bandaged, stitched shut with sutures that glow pink, cyan and purple,
> a dripping gold Cuban link swinging over a cyber-graffiti hoodie. Diamond grills flash when he grins._
>
> _He doesn't browse the web. He **resurrects** it: every button gets a soul-tag (`@e7`), every page bleeds
> clean Markdown, every console scream gets recorded. When a ref dies in an SPA re-render, he stitches it back
> together. When the job's done, the boom-bap drops._

That's the vibe. Underneath it's a sober, typed, tested toolkit for browser automation by LLM agents:

| capability | how |
| --- | --- |
| **DOM capture** | accessibility-style outline (`- button "Sign in" [ref=@e5]`), shadow DOM + same-origin iframes |
| **Self-healing refs** | each `@eN` stores id, test-id, role+name, text, CSS path, stable attrs; stale refs re-resolve exact → fuzzy-scored |
| **Markdown** | `@mozilla/readability` + Turndown + GFM (tables, fenced code with language), cleaner, heading-path semantic chunks |
| **Actions** | click (ref / selector / role+name / text), type with per-key delay, scroll smooth/instant, hover, drag & drop; trusted CDP input or synthetic events |
| **Console + network** | CDP `Runtime`/`Log`/`Network` domains, or page-world `console`/`fetch`/`XHR` hooks in extension-only mode |
| **HAR export** | HAR 1.2 built from captured traffic |
| **Screenshots** | viewport, full-page (`captureBeyondViewport`), element, **annotated** (neon boxes labelled with refs) |
| **Recording** | CDP `Page.startScreencast` frames → MP4 (ffmpeg, variable frame rate) · `tabCapture` + offscreen `MediaRecorder` WebM · Playwright `recordVideo` |
| **Bridges** | `attach` to your live Chrome · `launch` a controlled Chromium · `extension` mode over WebSocket |
| **Agent APIs** | MCP (stdio + Streamable HTTP, 15 tools), WebSocket (`/ws`), HTTP (`/api/command`) |
| **UI** | React side panel + popup: rain, blood splatter, glitch buttons, hip-hop loading screen, WebAudio-synthesized boom-bap on success |

<p align="center">
  <img src="docs/preview-sidepanel.png" width="300" alt="side panel" />
  <img src="docs/preview-dashboard.png" width="520" alt="dashboard" />
</p>

## Architecture

```mermaid
flowchart LR
  subgraph Agents
    CD[Claude Desktop / Code]:::a
    CU[Cursor]:::a
    PY[Python / Node scripts]:::a
    SDK[Anthropic API / Agent SDK]:::a
  end
  subgraph Bridge["bridge/ (Node 20, TypeScript)"]
    MCP[MCP server<br/>stdio + /mcp HTTP]
    WS[WebSocket /ws + HTTP /api/command]
    DRV{{Unified Driver}}
    REC[FrameRecorder → ffmpeg MP4]
  end
  subgraph Browsers
    LIVE[Your Chrome<br/>--remote-debugging-port]:::b
    PW[Playwright Chromium<br/>headless / headed]:::b
    subgraph EXT["extension/ (MV3)"]
      SW[service worker<br/>chrome.debugger CDP]
      CS[content script<br/>@pandaforge/core]
      OFF[offscreen recorder<br/>tabCapture]
      UI[side panel + popup]
    end
  end
  DASH[dashboard/ Next.js on Vercel / Firebase]:::d
  CORE[(packages/core<br/>snapshot · refs · markdown · actions · HAR)]:::c

  CD & CU -- stdio --> MCP
  SDK -- HTTP --> MCP
  PY -- ws/http --> WS
  MCP & WS --> DRV
  DRV -- attach: connectOverCDP --> LIVE
  DRV -- launch --> PW
  DRV -- extension: ws /ext --> SW
  SW <--> CS
  SW <--> OFF
  UI <--> SW
  DRV --> REC
  DASH -- HTTPS proxy --> WS
  CORE -. injected .-> PW & LIVE
  CORE -. bundled .-> CS
  classDef a fill:#12001c,stroke:#ff2bd6,color:#fff
  classDef b fill:#001a22,stroke:#00f0ff,color:#fff
  classDef c fill:#1a0028,stroke:#b14bff,color:#fff
  classDef d fill:#1c0007,stroke:#c4002f,color:#fff
```

The same in-page brain (`packages/core`) runs everywhere: bundled into the extension's content script and
injected by Playwright (`addInitScript`) in attach/launch modes, so snapshots, refs and markdown are identical
regardless of the transport.

## Repo layout

```
pandaforge/
├── packages/core/        # shared DOM brain + wire protocol + HAR builder (TS)
├── extension/            # MV3 extension (esbuild): background SW, content, page hook, offscreen, React UI
├── bridge/               # Node bridge: drivers (launch/attach/extension/remote), WS, HTTP, MCP, recorder
├── dashboard/            # Next.js App Router control room (Vercel / Firebase App Hosting / Docker)
├── hf-space/             # Gradio + Playwright Hugging Face Space (sdk: docker)
├── examples/             # Claude Desktop + Cursor MCP configs, Node WS, Python, Anthropic examples
├── scripts/              # e2e extension test, UI preview renderer
├── docker/ Dockerfile docker-compose.yml
├── .idx/dev.nix firebase.json   # Firebase Studio / App Hosting
└── .env.example LICENSE
```

## Quickstart

Requires Node ≥ 20 (ffmpeg is optional and enables MP4 output).

```bash
git clone https://github.com/YOUR_USER/pandaforge && cd pandaforge   # ← replace YOUR_USER
npm install
npx playwright install chromium          # browsers for launch mode
npm run build                            # core → extension/dist → bridge/dist
npm run smoke                            # launch mode vs https://example.com: snapshot + markdown + screenshots + HAR
npm run dev:bridge                       # bridge on http://127.0.0.1:8787 (launch mode)
```

Then, in another terminal:

```bash
node examples/node-ws-agent.mjs          # drives examples/fixtures/playground.html over WebSocket
node examples/mcp-http-client.mjs        # MCP over HTTP, records a screencast → recordings/*.mp4
python3 examples/python_agent.py https://example.com
```

Bridge endpoints: `GET /health` · `POST /api/command {cmd,args,tabId?}` · `GET /api/events?since=` ·
`GET /api/sessions` · `WS /ws` (agents) · `WS /ext` (extension) · `/mcp` (MCP Streamable HTTP).

### Load the extension (unpacked)

1. `npm run build -w extension` (or `npm run build`)
2. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, pick `extension/dist`
3. Pin 🐼 PandaForge. The popup has quick actions; **Open side panel** for the live feed, settings and actions.
4. For extension mode, start the bridge with `PANDAFORGE_MODE=extension` and set the bridge URL
   (`ws://localhost:8787/ext`) and token in the side panel ⚙ settings. It auto-reconnects.

Shortcuts: `Alt+Shift+P` opens the popup, `Alt+Shift+R` toggles tab recording (that keypress counts as the user gesture `tabCapture` needs).

## The three modes

| mode | start | uses | best for |
| --- | --- | --- | --- |
| `launch` (default) | `PANDAFORGE_MODE=launch npm run start -w bridge` | Playwright-controlled Chromium, `PANDAFORGE_HEADLESS=false` for headed | CI, Docker, clean sessions, video |
| `attach` | start Chrome with `--remote-debugging-port=9222 --user-data-dir=/tmp/pf-chrome`, then `PANDAFORGE_MODE=attach PANDAFORGE_CDP_URL=http://127.0.0.1:9222 npm run start -w bridge` | `chromium.connectOverCDP` → your tabs, cookies, logins | "use my browser" flows (DevTools-MCP style) |
| `extension` | `PANDAFORGE_MODE=extension npm run start -w bridge` + load the extension | MV3 extension over WS; DOM ops need no CDP; CDP (`chrome.debugger`) attached on demand for full-page shots, trusted input, screencast | your everyday profile, no special Chrome flags |

All three implement one `Driver` interface (`bridge/src/drivers/types.ts`), so every tool behaves the same.

> Recent Chrome versions refuse `--remote-debugging-port` on the **default** profile, so attach mode needs a separate
> `--user-data-dir`. Use extension mode if you want your everyday logged-in profile.

### Configuration (`.env.example`)

| var | default | |
| --- | --- | --- |
| `PANDAFORGE_MODE` | `launch` | `launch` \| `attach` \| `extension` |
| `PANDAFORGE_TOKEN` | — | Bearer token for HTTP/WS/MCP. **Auto-generated and printed** if host isn't loopback and none set |
| `PANDAFORGE_HOST` / `PANDAFORGE_PORT` | `127.0.0.1` / `8787` | |
| `PANDAFORGE_CDP_URL` | `http://127.0.0.1:9222` | attach mode |
| `PANDAFORGE_HEADLESS` | `true` | launch mode |
| `PANDAFORGE_RECORD_DIR` | `./recordings` | MP4/WebM output |
| `PANDAFORGE_START_URL`, `PANDAFORGE_VIEWPORT`, `PANDAFORGE_FOLLOW_TABS`, `PANDAFORGE_CHROME_PATH`, `PANDAFORGE_CORS_ORIGIN` | | |

## MCP setup

Tools: `snapshot`, `markdown`, `screenshot`, `click`, `type`, `scroll`, `hover`, `drag`, `console_logs`,
`network_log`, `har_export`, `record_start`, `record_stop`, `navigate`, `tabs`.

**Claude Desktop** — `examples/claude_desktop_config.json` (fix the absolute path):

```json
{ "mcpServers": { "pandaforge": { "command": "node", "args": ["/ABS/PATH/pandaforge/bridge/dist/mcp-stdio.js"], "env": { "PANDAFORGE_MODE": "launch", "PANDAFORGE_HEADLESS": "false" } } } }
```

**Cursor** — copy `examples/cursor/mcp.json` to `.cursor/mcp.json`. **Claude Code**:
`claude mcp add pandaforge -- node /ABS/PATH/pandaforge/bridge/dist/mcp-stdio.js`, or over HTTP:
`claude mcp add --transport http pandaforge http://localhost:8787/mcp`.

The stdio server boots its own driver **and** the HTTP/WS bridge (so the extension can still connect). If the
port is already taken by a running bridge, it automatically proxies to it. Set `PANDAFORGE_BRIDGE_URL` to force proxying.

Agent loop examples: `examples/claude-tool-loop.mjs` (Anthropic Messages API ⇄ MCP tools) and
`examples/claude-agent-sdk.mjs` (Claude Agent SDK with PandaForge as an HTTP MCP server). `cd examples && npm install` first.

## Docker

```bash
cp .env.example .env    # set PANDAFORGE_TOKEN and DASHBOARD_ACCESS_KEY
docker compose up --build
# bridge → http://localhost:8787  ·  dashboard → http://localhost:3000
```

The root `Dockerfile` uses `mcr.microsoft.com/playwright:v1.64.0-noble` (Chromium + deps), adds ffmpeg and Xvfb, and
runs the bridge in launch mode. Headed-in-container: `PANDAFORGE_HEADLESS=false PANDAFORGE_XVFB=1`.

## One-click deploys

> Replace **`YOUR_USER`** in every link below with the GitHub account/org you push this repo to.

### Vercel (dashboard)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FYOUR_USER%2Fpandaforge&root-directory=dashboard&project-name=pandaforge-dashboard&env=PANDAFORGE_BRIDGE_URL,PANDAFORGE_TOKEN,DASHBOARD_ACCESS_KEY&envDescription=Bridge%20URL%2C%20bridge%20token%20and%20a%20dashboard%20access%20key)

- Root directory: `dashboard`. Env: `PANDAFORGE_BRIDGE_URL` (public HTTPS URL of your bridge), `PANDAFORGE_TOKEN`, `DASHBOARD_ACCESS_KEY` (required on Vercel; the UI asks for it).
- ⚠ **Vercel Functions can't host the bridge.** The bridge needs long-lived WebSockets (extension + agents) and a real browser,
  so run it in Docker (Render, Fly.io, Railway, a VPS, a Hugging Face Docker Space, or your laptop behind a tunnel like
  `cloudflared tunnel --url http://localhost:8787`). The dashboard only proxies short HTTP calls to it.

### Firebase Studio / App Hosting

<a href="https://studio.firebase.google.com/import?url=https%3A%2F%2Fgithub.com%2FYOUR_USER%2Fpandaforge"><img height="32" alt="Open in Firebase Studio" src="https://cdn.firebasestudio.dev/btn/open_dark_32.svg"></a>

- `.idx/dev.nix` gives a workspace with Node 20, ffmpeg and Nix Chromium. It runs `npm install && npm run build` on create,
  starts the bridge on start, and previews the dashboard.
- ⚠ Google is **sunsetting Firebase Studio** (shutdown March 22, 2027; new workspace creation and sign-ups were disabled on June 22, 2026).
  The button only works for accounts that still have Studio access. Otherwise, use the same repo in Google AI Studio / Antigravity, or deploy the dashboard with **Firebase App Hosting**, which is separate and still available:
  `firebase init apphosting` → backend `pandaforge-dashboard`, root `dashboard` (see `firebase.json` + `dashboard/apphosting.yaml`),
  then `firebase apphosting:secrets:set pandaforge-token` and `pandaforge-dashboard-key`.

### Hugging Face Spaces

Two options:

1. **Lite Space** (`hf-space/`): Gradio + Playwright with snapshot/markdown/screenshot.
   ```bash
   huggingface-cli repo create pandaforge --type space --space_sdk docker
   git clone https://huggingface.co/spaces/YOUR_USER/pandaforge hf && cp -r hf-space/* hf/ && cd hf
   git add . && git commit -m "🐼 PandaForge space" && git push
   ```
2. **Full bridge Space**: create a Docker Space from the repo root (its `Dockerfile`) with `PANDAFORGE_PORT=7860`
   and `PANDAFORGE_TOKEN` as a **secret**, plus `app_port: 7860` in the Space README front-matter. You get all 15 MCP tools at
   `https://YOUR_USER-pandaforge.hf.space/mcp`.

## Development

```bash
npm run typecheck              # core + extension + bridge
npm run build:all              # + next build of the dashboard
npm run e2e:extension          # loads extension/dist in Playwright Chromium, runs the extension-mode suite
npm run preview:ui             # renders popup + side panel → docs/preview-*.png
npm run watch -w extension     # rebuild on change, then reload in chrome://extensions
```

## Honest caveats

- **`chrome.debugger` banner**: whenever the extension attaches CDP (full-page shots, trusted input, screencast, CDP-grade logs)
  Chrome shows "PandaForge started debugging this browser". Dismissing it detaches. DOM ops, synthetic actions, viewport/annotated
  screenshots and page-hook logs work without it. `autoAttachDebugger` is off by default.
- **`tabCapture` needs a user gesture**: the extension must have been invoked on that tab (popup click, `Alt+Shift+R`). Bridge-initiated
  `record_start {mode:"video"}` without one falls back to a CDP screencast automatically.
- **Extension-only network capture** sees `fetch`/XHR made by page scripts (status, headers, timing) but not documents, images or
  service-worker traffic. Attach CDP for the full picture and accurate HAR.
- **Cross-origin iframes** appear as placeholders in snapshots. Same-origin iframes and open shadow roots are fully walked.
- **Synthetic events** (extension mode without `trusted:true`) are `isTrusted=false`. Some sites ignore them, so use `trusted: true`
  (CDP) or launch/attach mode, where Playwright sends real input.
- **Playwright `recordVideo`** only works at context creation, so `record_start {mode:"video"}` in launch mode clones the session into
  a recording context. `screencast` mode records in place in every mode.
- **MV3 service workers sleep.** The WS ping every 20 s keeps it alive while connected (Chrome ≥ 116), and an alarm re-dials after eviction.
- Pages like `chrome://`, the Chrome Web Store, and PDF viewers can't be scripted by extensions.
- **Security**: the bridge can drive a browser that's logged into your accounts. Keep it on loopback, or set `PANDAFORGE_TOKEN`
  (it is auto-generated when bound publicly) and put TLS in front. The HF lite Space refuses private/loopback targets (SSRF guard).

## License

MIT. Go raise some DOMs. 🐼🩸
