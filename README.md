<div align="center">

# 🐼🩸 PANDAFORGE

**A gore-neon panda necromancer that raises dead DOMs and hands them to your AI agents.**

MV3 Chrome extension · CDP/Playwright bridge · MCP server · WebSocket stream · neon dashboard · Supabase persistence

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
| **Persistence (optional)** | Supabase sink: sessions + console/network/action events → Postgres (RLS), screenshots/HAR/videos → private Storage bucket, live feed over Realtime, magic-link auth on the dashboard |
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
  DASH[dashboard/ Next.js on Vercel]:::d
  SB[(Supabase<br/>Postgres · Storage · Realtime · Auth)]:::c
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
  DRV -. optional sink .-> SB
  SB -. realtime + signed URLs .-> DASH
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
├── bridge-vercel/        # serverless bridge for Vercel: per-request Chromium, /api/command + batch, stateless MCP
├── dashboard/            # Next.js App Router control room (Vercel / Docker), optional Supabase Auth
├── files/extension/      # dedicated clean distribution directory for unpacked Chrome MV3 extension
├── hf-space/             # Gradio + Playwright Hugging Face Space (sdk: docker)
├── examples/             # Claude Desktop + Cursor MCP configs, Node WS, Python, Anthropic examples
├── scripts/              # build installer, package extension, PDF generator, e2e extension test
├── docker/ Dockerfile docker-compose.yml
├── supabase/             # config.toml, migrations (sessions/events/artifacts + RLS, storage bucket, realtime), PGlite test
└── .env.example LICENSE
```

## Quickstart

Requires Node ≥ 20 (ffmpeg is optional and enables MP4 output).

```bash
git clone https://github.com/kwizzlesurp10-ctrl/pandaforge && cd pandaforge   # private repo: needs access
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

1. Run `npm run package:extension` (or `npm run build`) to populate the dedicated `files/extension/` directory.
2. Open `chrome://extensions` (Chrome/Chromium), `brave://extensions` (Brave), or `edge://extensions` (Edge).
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the dedicated unpacked folder:
   - Dedicated repository path: `/home/keef/pandaforge/files/extension`
   - Build output path: `extension/dist`
   - Standalone installer path: `~/.local/opt/PandaForge/extension/dist`
5. Pin 🐼 PandaForge in your extensions toolbar. The popup provides quick actions; click **OPEN SIDE PANEL** for live streaming telemetry, settings, and action runner.
6. Start the local bridge with `scripts/start-dashboard.sh` (or `PANDAFORGE_MODE=extension node bridge/dist/server.js`) and confirm connection status in the side panel.

For complete browser setup guides and troubleshooting, see [docs/EXTENSION_SETUP.md](docs/EXTENSION_SETUP.md).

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
| `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` + `PANDAFORGE_SUPABASE_OWNER_ID` | off | enable the Supabase sink (see [Supabase](#supabase-optional-persistence--auth)) |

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

## Standalone Executable Installer

PandaForge provides a self-extracting Linux executable installer (`pandaforge-installer.run`) that deploys Bridge, Standalone Dashboard, Unpacked MV3 Extension, and desktop shortcuts (`~/Desktop/pandaforge-dashboard.desktop`):

```bash
# Build the installer
npm run build:installer

# Install with default prefix (~/.local/opt/PandaForge) and desktop shortcut
./dist/pandaforge-installer.run

# Or install and launch immediately
./dist/pandaforge-installer.run --start
```

## Documentation PDF Manual

Compile the complete publication-grade PDF manual:

```bash
npm run generate:pdf
```
Output is compiled to `docs/pandaforge-manual.pdf` with a root convenience symlink at `pandaforge-manual.pdf`.

## Docker

```bash
cp .env.example .env    # set PANDAFORGE_TOKEN and DASHBOARD_ACCESS_KEY
docker compose up --build
# bridge → http://localhost:8787  ·  dashboard → http://localhost:3000
```

With a local Supabase stack (`npm run supabase -- start`, needs Docker), set in `.env`:
`SUPABASE_URL=http://host.docker.internal:54321` (the bridge container reaches the host), `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`
(the browser reaches it), plus the keys printed by `supabase status`. The `NEXT_PUBLIC_*` values are dashboard **build args**, so re-run `--build` after changing them.

The root `Dockerfile` uses `mcr.microsoft.com/playwright:v1.64.0-noble` (Chromium + deps), adds ffmpeg and Xvfb, and
runs the bridge in launch mode. Headed-in-container: `PANDAFORGE_HEADLESS=false PANDAFORGE_XVFB=1`.

## One-click deploys

> The repo is private (`kwizzlesurp10-ctrl/pandaforge`), so the Vercel button only works for accounts with access to it.
> Replace **`YOUR_HF_USER`** with your Hugging Face username.

### Vercel (dashboard)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fkwizzlesurp10-ctrl%2Fpandaforge&root-directory=dashboard&project-name=pandaforge-dashboard&env=PANDAFORGE_BRIDGE_URL,PANDAFORGE_TOKEN,DASHBOARD_ACCESS_KEY&envDescription=Bridge%20URL%2C%20bridge%20token%20and%20a%20dashboard%20access%20key%20(Supabase%20vars%20are%20optional%2C%20see%20README))

- Root directory: `dashboard` (its `vercel.json` installs from the repo root so npm workspaces resolve). Env: `PANDAFORGE_BRIDGE_URL` (public HTTPS URL of your bridge), `PANDAFORGE_TOKEN`, and
  `DASHBOARD_ACCESS_KEY` (required on Vercel unless Supabase Auth is configured; the UI asks for it).
- Optional Supabase Auth: add the **Supabase integration** (Vercel → Integrations → Supabase → connect a project). It injects
  `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (newer projects: `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; both work).
  Then add `DASHBOARD_ALLOWED_EMAILS` (and/or `PANDAFORGE_SUPABASE_OWNER_ID`) yourself and **redeploy**, because public vars are inlined at build time.
  The integration also adds `SUPABASE_SERVICE_ROLE_KEY` as a server-only var. The dashboard never reads it; you can delete it from the Vercel project.
- The dashboard works with either bridge flavour. Against the **serverless bridge** it re-opens your last page before each
  command, shows each command's console/network/log events in the feed when it finishes, and offers a `batch` command.

### Vercel (bridge, serverless) — live at `https://pandaforge-bridge.vercel.app`

`bridge-vercel/` is a second Vercel project (root directory `bridge-vercel`, Fluid compute, Node 22) that runs the **same**
`PlaywrightDriver` and MCP tool definitions as the Docker bridge, but launches a fresh headless Chromium
([`@sparticuz/chromium`](https://github.com/Sparticuz/chromium) + `playwright-core`) for every request and closes it afterwards.

| endpoint | auth | notes |
| --- | --- | --- |
| `GET /health` | public (details with token) | `mode: "serverless"`; never launches a browser |
| `POST /api/command` | `Authorization: Bearer $PANDAFORGE_TOKEN` | `{ cmd, args, url? }`. `url` opens a page first. `cmd: "batch"` runs `args.steps: [{cmd,args}…]` (max 50) in one browser; a `{"cmd":"wait","args":{"ms":1000}}` step pauses for slow pages, and clicks/submits auto-wait for the next page load |
| `POST /mcp` | bearer (or `?token=`) | MCP streamable HTTP, **stateless** (no sessions, no SSE `GET`). 16 tools: the 15 below + `batch`. Page tools take an optional `url` |
| `/ws`, `/ext` | — | `426`: no WebSockets on Vercel |

```bash
curl -s https://pandaforge-bridge.vercel.app/api/command -H "authorization: Bearer $PANDAFORGE_TOKEN" -H 'content-type: application/json' \
  -d '{"cmd":"batch","args":{"steps":[{"cmd":"navigate","args":{"url":"https://example.com"}},{"cmd":"snapshot"},{"cmd":"click","args":{"ref":"@e1"}},{"cmd":"markdown"}]}}'
```

Deploy your own: Vercel → New Project → this repo → Root Directory `bridge-vercel` (its `vercel.json` sets install/build, the
300 s `maxDuration` and the rewrites) → env `PANDAFORGE_TOKEN` → Deploy. Then set the dashboard's `PANDAFORGE_BRIDGE_URL` to it and redeploy.
Local run: `npm run build -w @pandaforge/core && cd bridge-vercel && npm ci && node build.mjs && PANDAFORGE_TOKEN=dev node scripts/local.mjs` (port 8788).

**What changes vs. the long-running (Docker / Render) bridge**

- **No persistent browser.** Tabs, cookies, logins and `@eN` refs live for one request. Use `batch` (or `url`) for multi-step flows.
- **No WebSockets**: no `/ws` agent socket, no live event/frame stream, no `/ext` extension mode, and the Android companion app
  (WebSocket-only today) can't connect. The dashboard feed shows each request's events after it finishes.
- **MCP is stateless**: every `tools/call` is independent; `GET /mcp` (server-sent events) returns 405.
- **Recording** works only inside one `batch` (`record_start` … `record_stop`); the MP4 (ffmpeg-static) comes back base64 in the
  response if it's under ~3 MB. Playwright `video` mode isn't available. Nothing is kept on disk.
- **Console / network / HAR** only cover what happened during that request.
- **Limits**: 300 s per request (Pro allows up to 800 s: raise `maxDuration` in `bridge-vercel/vercel.json`), 4.5 MB response cap
  (use `format: "jpeg"` for big full-page shots), ~1–3 s cold start per request for Chromium.
- **Cost**: Fluid compute Active CPU + provisioned memory per request, billed against the Pro plan's included usage. Idle costs nothing.
- Attach mode (your logged-in Chrome) and extension mode still need the Docker bridge on your machine.

**Why not Vercel Sandbox?** Sandbox could run the full Docker bridge (WS included), but a session is capped (45 min Hobby / 24 h Pro),
each sandbox gets a new URL, and an always-on 2 vCPU / 4 GB sandbox is roughly $60+/month in provisioned memory alone. The
serverless bridge keeps a stable URL and costs nothing at idle.

### Supabase (optional persistence + auth)

Everything works without Supabase. Turn it on to keep a history of sessions, logs and artifacts, watch events live, and log in with a magic link.

| table / object | contents |
| --- | --- |
| `public.sessions` | one row per bridge run (mode, host, agent, start/end) |
| `public.events` | console / network / action / log / status entries as `jsonb` (append-only, published to Realtime) |
| `public.artifacts` | metadata for screenshots, HAR files and videos stored in the private `artifacts` bucket at `<owner>/<session>/…` |

Row Level Security on all three: users read and write only rows where `owner_id = auth.uid()`. Storage policies do the same on the first path folder.

1. **Create the schema** in your project (dashboard → New project, then):
   ```bash
   npm run supabase -- login
   npm run supabase -- link --project-ref YOUR_PROJECT_REF
   npm run supabase -- db push          # applies supabase/migrations/*.sql (tables, RLS, bucket, realtime)
   ```
   No CLI? Paste `supabase/migrations/*_pandaforge_schema.sql`, then `*_pandaforge_storage.sql`, into **SQL Editor → Run**.
2. **Auth → URL Configuration**: Site URL = your dashboard URL, and add `https://YOUR-DASHBOARD.vercel.app/auth/callback` to the redirect URLs.
   Email (magic link) is enabled by default. The built-in mailer is heavily rate-limited, so configure custom SMTP for real use.
   Consider turning off "Allow new users to sign up" once your account exists.
3. **Create your user**: sign in on the dashboard once with a magic link (or Auth → Users → Add user), then copy its **User UID**.
4. **Bridge** (Docker / Render / HF Space secrets, never the browser or extension):
   ```bash
   SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=…          # Settings → API (or a sb_secret_… key in SUPABASE_SECRET_KEY)
   PANDAFORGE_SUPABASE_OWNER_ID=<User UID from step 3>
   ```
   `/health` then reports `supabase.enabled: true` with insert, upload and drop counters. The sink batches writes, never blocks or
   fails a command, redacts `authorization`/`cookie`-style headers and typed text, and drops request bodies unless `PANDAFORGE_SUPABASE_LOG_BODIES=true`.
5. **Dashboard** (Vercel): integration vars from above + `DASHBOARD_ALLOWED_EMAILS=you@example.com`. The UI and `/api/*` now require a signed-in user.
   Bridge control is allowed only for allow-listed emails or the owner UID. `x-dashboard-key: $DASHBOARD_ACCESS_KEY` keeps working for scripts.
   The page gains a **realtime** feed tab and an **artifacts** gallery (1-hour signed URLs).

**Local stack** (needs Docker): `npm run supabase -- start` serves API `http://127.0.0.1:54321`, Studio `:54323`, and the Mailpit inbox for
magic links at `:54324`, and applies the migrations. Use the printed anon/publishable and service-role/secret keys. Reset with `npm run supabase -- db reset`.

### Render (bridge, long-running)

> The hosted Render service is no longer running; the live bridge is the Vercel one above. `render.yaml` still works if you want a persistent bridge with WebSockets.

`render.yaml` describes the bridge as a Docker web service (`pandaforge-bridge`, **Starter** plan, $7/mo, 512 MB). Create it from the
Blueprint, or by hand: New → Web Service → this repo → Docker, health check path `/health`, and the env vars from `render.yaml`.
The Render GitHub app needs access to the repo, since it's private.

- The bridge binds `0.0.0.0:$PORT` automatically. `/health` is public but minimal; everything else needs `Authorization: Bearer $PANDAFORGE_TOKEN`
  (or `?token=` for WebSocket clients). Put the same token and `PANDAFORGE_BRIDGE_URL=https://<service>.onrender.com` on the Vercel dashboard and redeploy.
- MCP over HTTP: `https://<service>.onrender.com/mcp` with the bearer header. Agents' WebSocket: `wss://<service>.onrender.com/ws?token=…`.
  The extension can dial `wss://<service>.onrender.com/ext?token=…`, but only a bridge in `extension` mode uses it, and this one runs `launch`.
- 512 MB is tight for Chromium: keep few tabs open, and avoid long screencasts. Upgrade to Standard (2 GB) if Render reports OOM restarts.

### Hugging Face Spaces

Two options:

1. **Lite Space** (`hf-space/`): Gradio + Playwright with snapshot/markdown/screenshot.
   ```bash
   huggingface-cli repo create pandaforge --type space --space_sdk docker
   git clone https://huggingface.co/spaces/YOUR_HF_USER/pandaforge hf && cp -r hf-space/* hf/ && cd hf
   git add . && git commit -m "🐼 PandaForge space" && git push
   ```
2. **Full bridge Space**: create a Docker Space from the repo root (its `Dockerfile`) with `PANDAFORGE_PORT=7860`
   and `PANDAFORGE_TOKEN` as a **secret**, plus `app_port: 7860` in the Space README front-matter. You get all 15 MCP tools at
   `https://YOUR_HF_USER-pandaforge.hf.space/mcp`.

## Development

```bash
npm run typecheck              # core + extension + bridge
npm run build:all              # + next build of the dashboard
npm test                       # bridge unit tests (Supabase sink with a mocked client + fake REST/Storage server)
                               # + supabase/migrations applied to PGlite with RLS/storage/realtime assertions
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

- **Supabase sink** uses the service-role key, which bypasses RLS, so keep it on the bridge host only. Every row is stamped with
  `PANDAFORGE_SUPABASE_OWNER_ID`, so one bridge writes for one user. Events are best-effort: on a DB error a batch is dropped
  (counted in `/health`), never retried forever. Uploads are capped by the bucket limit (500 MiB) **and** your plan's global
  upload limit (50 MB on Free), so long MP4s may be rejected there.
- **Magic links can create accounts** unless you disable sign-ups. RLS keeps strangers' views empty, and `DASHBOARD_ALLOWED_EMAILS`
  keeps them away from the bridge, but set it.

## License

MIT. Go raise some DOMs. 🐼🩸
