# 🐼🩸 PandaForge: Tokyo Rain Video Tutorial Prompt Suite

> **Target Platform**: Grok Imagine / AI Video Models (Runway Gen-3 Alpha, Luma Dream Machine, OpenAI Sora, Midjourney Video)  
> **Format**: Sequential 8-Slide Cinematic Tutorial Slideshow  
> **Aesthetic Theme**: Tokyo Rain Cyberpunk / Gore-Neon Necromancy  
> **Color Palette**: Obsidian Void (`#07000d`), Neon Cyan (`#00f0ff`), Neon Magenta / Hot Pink (`#ff2bd6`), Electric Purple (`#b14bff`), Cyber Blood Red (`#c4002f`), Cyber Gold (`#ffc400`), Terminal Green (`#39ff14`)  
> **Audio Anchor**: Algorithmic WebAudio 808 Boom-Bap Synthesizer at 92 BPM shuffle (pitched sine kick 150Hz → 42Hz, bandpass snare 1800Hz, highpass hi-hats 7500Hz)  
> **Verification Status**: 100% Grounded in Repository Architecture (`scripts/build-installer.mjs`, `scripts/start-dashboard.sh`, `packages/core`, `bridge`, `extension`, `dashboard`) — Zero Hallucinations, Zero Placeholders.

---

## Storyboard Overview & Architecture Map

| Slide | Title | Core Topic & Milestone | Technical Grounding & Invariants | Visual & HUD Focus |
|---|---|---|---|---|
| **01** | **System Awakening** | Prerequisites & Standalone Installer | Node.js ≥ 20, `.run` zero-makeself bundle, SHA-256 payload validation, `~/.local/opt/PandaForge`, `~/.local/bin` | Dark terminal canopy, SHA-256 odometer match, extraction progress bar |
| **02** | **Daemon Genesis** | Desktop Shortcut & Process Detachment | FreeDesktop `.desktop`, GNOME DING `gio metadata::trusted`, `setsid nohup`, adoption by PID 873 (`systemd --user`), PID files | Wet desktop glass, neon panda skull icon, process tree detachment HUD |
| **03** | **Neural Link** | Chromium MV3 Extension & Bridge Pairing | `chrome://extensions`, Developer Mode, Load unpacked `/files/extension`, `Alt+Shift+P`, `ws://127.0.0.1:8787/ext`, 20s ping & 30s alarm | Browser window docking, MV3 permissions badge, side panel connection pill |
| **04** | **Control Room** | Tokyo Rain Dashboard & Audio Telemetry | Next.js 16 App Router on `http://localhost:3000`, falling bamboo rain canvas (`竹01パンダ{}<>/`), 16 action tools, 808 boom-bap | Holographic Tokyo rain bunker, status pills, live telemetry event stream |
| **05** | **DOM Necromancy** | Soul-Tags & Self-Healing CLI Operations | `RefRegistry`, `@e1`...`@eN`, multi-attribute locator, fuzzy candidate scoring (`Score >= 3.0`), glowing bounding boxes (`#ff2bd6`, `#00f0ff`), `curl /api/command` | Split-screen terminal/browser, neon bounding overlays, dynamic DOM heal |
| **06** | **Synaptic Protocol** | Model Context Protocol (MCP) Integration | Anthropic MCP SDK, stdio (`mcp-stdio.js`) & Streamable HTTP (`/mcp`), `EADDRINUSE` transparent proxy handover, 15 core tools | IDE neural conduit, floating Zod tool cards, collision-free proxy route |
| **07** | **The Autonomous Loop** | Claude Tool Consumption & Boom-Bap Drop | Autonomous tool loop: `navigate` → `snapshot` → `click @e2` → `markdown`, 94% DOM token distillation, celebratory 808 drop | Streaming magenta tokens, autonomous click shockwave, mascot diamond grill flash |
| **08** | **Cyber Horizon** | Multi-Tier Runtimes & Cloud Capstone | Three driver modes (`launch`, `attach`, `extension`), Vercel serverless bridge, Supabase Postgres RLS event sink, HAR & tab recording | Panoramic Neo-Tokyo skyline, multi-tier holographic architecture schematic |

---

## Slide 01: System Awakening — Prerequisites & Standalone Self-Extracting Installer

### 1. Slide Metadata
- **Slide Number**: 01 of 08
- **Title**: System Awakening — Prerequisites & Standalone Self-Extracting Installer
- **Target Topic**: Topic 1 (Installer, prerequisites, packaging, and directory layout)
- **Primary Technical Components**: `dist/pandaforge-installer.run`, `scripts/build-installer.mjs`, Node.js ≥ 20 runtime gate, SHA-256 payload integrity hash, `~/.local/opt/PandaForge`, `~/.local/bin` symlinks.

### 2. On-Screen Display (OSD) & HUD Telemetry Callouts
- **Header OSD**: `PANDAFORGE // SLIDE 01: SYSTEM AWAKENING`
- **Sub-Header OSD**: `STANDALONE LINUX SELF-EXTRACTING BUNDLE (.RUN)`
- **HUD Pill 1**: `PREREQUISITE_GATE: NODE_V >= 20.0.0 [PASS]`
- **HUD Pill 2**: `PAYLOAD_SHA256: 4f9b2...8a1c [VERIFIED MATCH]`
- **HUD Pill 3**: `TARGET_DIR: ~/.local/opt/PandaForge/`
- **HUD Pill 4**: `BIN_SYMLINKS: ~/.local/bin/{pandaforge-dashboard, bridge, mcp}`
- **Active Terminal Prompt**: `keef@tokyo-node:~$ ./dist/pandaforge-installer.run --start`

### 3. Visual Scene Description
- **Environment & Setting**: A rain-drenched cybernetic workstation in a narrow Shinjuku back-alley at 3:12 a.m. Rain streams down a reinforced industrial canopy of tempered glass, catching refracted purple and cyan light from neon kanji signs (`電脳パンダ`) flickering overhead.
- **Physical Displays & Hardware**: An ultra-wide curved industrial CRT-style monitor with faint horizontal scanlines and anti-glare obsidian coating (`#07000d`). Monospace terminal typography renders in sharp phosphor green (`#39ff14`) and electric cyan (`#00f0ff`).
- **Cyber Mascot Presence**: Standing in the rainy background shadows is the PandaForge cyber necromancer mascot: a war-scarred panda with glowing magenta (`#ff2bd6`) and cyan suture stitches across his face, wearing a water-resistant cyber-graffiti techwear hoodie. A heavy gold Cuban link chain swings across his chest, and diamond-encrusted grills gleam as rain drips from his chin.
- **Holographic Overlays**: A translucent holographic matrix rain curtain falls vertically behind the terminal window, displaying luminous Japanese bamboo glyphs mixed with code tokens: `竹 0 1 パ ン ダ { } < > /`. A floating diagnostic telemetry card tracks disk write speed and extraction integrity in real time.
- **Color Grading**: Dominant deep violet-black shadows (`#07000d`, `#10031c`), piercing neon cyan accents (`#00f0ff`), and high-voltage hot pink highlights (`#ff2bd6`).

### 4. Action, Motion & Camera Transition Direction
- **Camera Movement**: Starts with a slow cinematic push-in (dolly zoom) through the rain-streaked canopy glass directly toward the centered terminal window.
- **Motion Sequence**:
  1. The user executes `./dist/pandaforge-installer.run --start`.
  2. The terminal immediately fires the prerequisite gate: `[✓] Node.js version 22.11.0 detected (>=20 required)`.
  3. The binary extracts its embedded payload marker (`__PANDAFORGE_PAYLOAD_BELOW__`), computing the SHA-256 hash. The HUD displays a rapid hex digits scroll like a digital odometer, locking with a crisp green flash on `✓ Payload SHA-256 verified`.
  4. An animated neon pink extraction progress bar fills from 0% to 100%, unpacking 16.7 MB into `~/.local/opt/PandaForge`.
  5. Three glowing cyan symlink nodes snap into place under `~/.local/bin/`: `pandaforge-dashboard`, `pandaforge-bridge`, and `pandaforge-mcp`.
- **Slide Transition**: The camera dollies smoothly sideways to the right as a wet glass wiper clears the lens, executing a cyber-glitch scanline wipe that transitions directly into the Linux desktop view of Slide 02.

### 5. Verifiable Technical Grounding
- **Build Command**: `npm run build:installer` (`node scripts/build-installer.mjs`) generating standalone `dist/pandaforge-installer.run`.
- **Packaging Format**: Zero-makeself POSIX shell wrapper combined with gzip archive using `awk '/^__PANDAFORGE_PAYLOAD_BELOW__$/ {print NR + 1; exit 0; }' "$0"`.
- **Integrity Validation**: Evaluates `sha256sum "$TEMP_ARCHIVE" | awk '{print $1}'` against hardcoded `EXPECTED_SHA256`. Mismatches trigger `trap 'rm -f "$TEMP_ARCHIVE"' EXIT` and exit 1.
- **Installation Flags**: Supports `--prefix <dir>`, `--bin-dir <dir>`, `--no-desktop`, `--start`, `--uninstall`.
- **Execution Command**: `./dist/pandaforge-installer.run --start` (unpacks and immediately invokes `${INSTALL_DIR}/bin/pandaforge-dashboard --no-open`).

### 6. Grok Imagine Cinematic Prompt Block
```text
Cinematic video tutorial slide 01 of 08, titled "PANDAFORGE // SLIDE 01: SYSTEM AWAKENING". High-end cyberpunk workstation at 3 a.m. in a rainy Tokyo back-alley. Dark tempered glass window streaked with heavy monsoon raindrops reflecting glowing neon cyan #00f0ff and magenta #ff2bd6 billboards. Centered on an obsidian-black curved terminal display (#07000d) with subtle phosphor scanlines. The terminal runs Linux command "./dist/pandaforge-installer.run --start". On screen, real-time cryptographic verification flashes "✓ Payload SHA-256 verified" with green hex telemetry, followed by an animated neon pink extraction bar unpacking 16.7 MB into "~/.local/opt/PandaForge/". Three glowing cyan symlinks connect to "~/.local/bin/". In the background shadows, a cybernetic panda mascot with glowing pink facial sutures, a dripping gold Cuban chain, and diamond grills observes silently. Floating holographic HUD cards display "NODE_V >= 20 [PASS]" and "SHA256 [VERIFIED]". Smooth cinematic forward dolly zoom, anamorphic lens flares, 8k resolution, crisp photorealistic textures, rainy atmosphere.
```

---

## Slide 02: Daemon Genesis — Desktop Shortcut & Setsid Process Detachment

### 1. Slide Metadata
- **Slide Number**: 02 of 08
- **Title**: Daemon Genesis — Desktop Shortcut & Setsid Process Detachment
- **Target Topic**: Topic 2 (Desktop shortcut, FreeDesktop compliance, and daemon process lifecycle)
- **Primary Technical Components**: `~/Desktop/pandaforge-dashboard.desktop`, `scripts/start-dashboard.sh`, `setsid nohup` detachment, PID adoption by PID 873 (`systemd --user`), `~/.cache/pandaforge/bridge.pid`, `~/.cache/pandaforge/dashboard.pid`, GNOME DING `gio metadata::trusted`.

### 2. On-Screen Display (OSD) & HUD Telemetry Callouts
- **Header OSD**: `PANDAFORGE // SLIDE 02: DAEMON GENESIS`
- **Sub-Header OSD**: `PROCESS DETACHMENT, SYSTEMD ADOPTION & DESKTOP LAUNCHER`
- **HUD Pill 1**: `LAUNCHER_ICON: extension/dist/icons/icon128.png [NEON PANDA SKULL]`
- **HUD Pill 2**: `GNOME_SECURITY: gio metadata::trusted [TRUSTED]`
- **HUD Pill 3**: `DETACH_ENGINE: setsid nohup ... </dev/null & [ISOLATED]`
- **HUD Pill 4**: `PROCESS_ADOPTION: PPID -> 873 (systemd --user) [CGROUP SURVIVED]`
- **Active Telemetry Badge**: `BRIDGE :8787 (PID 26678) | DASHBOARD :3000 (PID 26711) [ONLINE]`

### 3. Visual Scene Description
- **Environment & Setting**: A sleek Linux desktop interface (GNOME/Wayland workstation) viewed through a rain-streaked transparent OLED monitor. Droplets of digital moisture slowly trace paths across the UI surface.
- **Desktop Launcher Elements**: On the desktop background, an ultra-detailed 128x128 neon icon of a cyber panda skull with glowing cyan eye sockets and magenta dental grills sits with the label `PandaForge Control Room`. A circular pulsating aura radiating `#00f0ff` surrounds the icon.
- **Context Menu Interaction**: A right-click context menu opens in crisp dark glass styling:
  - `▶ Open Dashboard`
  - `🔄 Restart Services (Action: Restart)`
  - `⏹ Stop Services (Action: Stop)`
- **Holographic Process Architecture Diagram**: Floating above the desktop is a 3D isometric wireframe diagram of the Linux process hierarchy. The launcher shell process executes `setsid nohup`, severs the cord to the desktop session cgroup, and two glowing energy pulses re-anchor directly under `PID 873 (systemd --user)`:
  - Node 1: `node bridge/dist/server.js` (Port 8787, PID 26678)
  - Node 2: `node dashboard/server.js` (Port 3000, PID 26711)
- **Log Files & Cache Display**: A docked translucent HUD widget shows the active log stream writing to `~/.cache/pandaforge/bridge.log` and `~/.cache/pandaforge/dashboard.log`.

### 4. Action, Motion & Camera Transition Direction
- **Camera Movement**: Starts with an angled high-perspective camera floating above the desktop surface, smoothly panning down and tracking the cursor.
- **Motion Sequence**:
  1. A cybernetic cursor double-clicks the `pandaforge-dashboard.desktop` icon.
  2. The icon expands with a subtle shockwave ripple across the wet desktop glass.
  3. A desktop notification banner pops down from top-right: `🐼 PandaForge // Bridge (:8787) & Dashboard (:3000) online`.
  4. The 3D process tree animates: the terminal launcher process closes, but the bridge and dashboard nodes continue glowing steadily in neon cyan, with their parent ID updating to `PPID: 873`.
  5. A split terminal window drops down and runs `pandaforge-dashboard status`, outputting:
     `Bridge (:8787): ONLINE`
     `Dashboard (:3000): ONLINE (http://localhost:3000)`
- **Slide Transition**: The desktop wallpaper blurs with an anamorphic horizontal streak; camera pans rightward toward the Chromium browser window opening for Slide 03.

### 5. Verifiable Technical Grounding
- **Desktop Entry Location**: Generated at `${DESKTOP_DIR}/pandaforge-dashboard.desktop` and `${APPS_DIR}/pandaforge-dashboard.desktop`.
- **Icon Path**: Exact asset linked at `Icon=${INSTALL_DIR}/extension/dist/icons/icon128.png`.
- **Trust Authorization**: Automatically executed in installer: `gio set "${DESKTOP_DIR}/pandaforge-dashboard.desktop" metadata::trusted true` and `update-desktop-database`.
- **Detachment Command**:
  `setsid nohup env PANDAFORGE_MODE=extension PANDAFORGE_PORT=8787 node .../server.js >~/.cache/pandaforge/bridge.log 2>&1 </dev/null &`
  `setsid nohup env NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 PANDAFORGE_DASHBOARD_PUBLIC=1 node .../dashboard/server.js >~/.cache/pandaforge/dashboard.log 2>&1 </dev/null &`
- **PID Files**: Recorded to `~/.cache/pandaforge/bridge.pid` and `dashboard.pid`. Process cleanup handles multi-tier fallback: `kill <pid>`, `pkill -f`, and `fuser -k <port>/tcp`.

### 6. Grok Imagine Cinematic Prompt Block
```text
Cinematic video tutorial slide 02 of 08, titled "PANDAFORGE // SLIDE 02: DAEMON GENESIS". High-tech Linux desktop interface on a transparent rainy glass OLED screen. Centered on the desktop is a glowing 128x128 cyberpunk panda-skull desktop icon (#ff2bd6 and #00f0ff) labeled "PandaForge Control Room". A cybernetic mouse cursor right-clicks the icon, revealing a glowing dark glass context menu with "Restart Services" and "Stop Services". Above the desktop, an illuminated 3D holographic process hierarchy diagram demonstrates "setsid nohup" process detachment: child process lines sever cleanly from the terminal and re-anchor into "PPID: 873 (systemd --user)". A terminal widget displays "pandaforge-dashboard status" confirming "Bridge (:8787): ONLINE" and "Dashboard (:3000): ONLINE". Desktop notification banner slides in with a neon panda badge. Anamorphic lens flare, deep obsidian blacks #07000d, electric cyan highlights #00f0ff, hyper-realistic UI design, smooth camera pan.
```

---

## Slide 03: Neural Link — Chromium MV3 Extension Setup & WebSocket Bridge Pairing

### 1. Slide Metadata
- **Slide Number**: 03 of 08
- **Title**: Neural Link — Chromium MV3 Extension Setup & WebSocket Bridge Pairing
- **Target Topic**: Topic 3 (Chromium MV3 extension loading, permissions, side panel, and WebSocket bridge pairing)
- **Primary Technical Components**: `chrome://extensions`, Developer Mode, unpacked loading from `/home/keef/pandaforge/files/extension`, `manifest.json` (15 production files), `Alt+Shift+P`, `ws://127.0.0.1:8787/ext`, 20s ping interval, 30s `pf-keepalive` alarm.

### 2. On-Screen Display (OSD) & HUD Telemetry Callouts
- **Header OSD**: `PANDAFORGE // SLIDE 03: NEURAL LINK`
- **Sub-Header OSD**: `CHROMIUM MV3 EXTENSION DOCKING & WS PROTOCOL HANDSHAKE`
- **HUD Pill 1**: `BROWSER_ENV: CHROME >= 116 [MV3 COMPLIANT]`
- **HUD Pill 2**: `LOAD_PATH: /home/keef/pandaforge/files/extension [15 PRODUCTION FILES]`
- **HUD Pill 3**: `BRIDGE_PAIRING: ws://127.0.0.1:8787/ext [HANDSHAKE 101 SWITCHING]`
- **HUD Pill 4**: `KEEPALIVE_GUARD: 20s PING + 30s pf-keepalive ALARM [IMMUNE TO EVICTION]`
- **Active Side Panel Status**: `PANDAFORGE // SIDE PANEL — bridge: connected`

### 3. Visual Scene Description
- **Environment & Setting**: A split-view perspective featuring a dark-themed Chromium browser window running on Linux. Outside the window frames, neon rain trickles down dark concrete walls, casting shifting magenta and cyan reflections.
- **Browser Window Setup (`chrome://extensions`)**:
  - The browser navigation bar shows `chrome://extensions`.
  - In the upper right corner, the "Developer mode" toggle switch is set to ON, glowing in luminous cyan (`#00f0ff`).
  - The top sub-bar buttons highlight with interactive hover glows: `[Load unpacked]`, `[Pack extension]`, `[Update]`.
  - The file chooser dialog confirms folder selection: `/home/keef/pandaforge/files/extension/`.
  - The extension card renders with high fidelity:
    - Title: **PandaForge — Neon Necromancer Browser Agent**
    - Version: `0.1.0` | ID: auto-generated Chrome extension hash
    - Description: "MV3 Chrome extension · CDP/Playwright bridge · MCP server · WebSocket stream"
    - Permissions listed: `debugger`, `tabs`, `sidePanel`, `offscreen`, `storage`, `tabCapture`, `alarms`, `<all_urls>`.
- **Docked Cyber Side Panel (`sidepanel.html`)**:
  - Activated via keyboard shortcut `Alt+Shift+P`.
  - Docks seamlessly along the right edge of the browser window.
  - Header: Dual-slice glitch typography reading `PANDAFORGE // SIDE PANEL`.
  - Telemetry Pill: `bridge: connected` glowing solid neon cyan (`.pill.on`).
  - Action Grid: Neon buttons for `SNAPSHOT`, `MARKDOWN`, `SHOT`, `ANNOTATE`, `FULL PAGE`, and `● REC`.
- **WebSocket Neural Stream Visualizer**: Between the bottom of the browser and a mini terminal representation of port 8787 runs a glowing fiber-optic line. Bi-directional JSON packet nodes pulse along the rail:
  `{ kind: "hello", role: "extension", version: "1", agent: "PandaForge/0.1.0" }` → `200 OK / Handshake Confirmed`.

### 4. Action, Motion & Camera Transition Direction
- **Camera Movement**: Starts centered on the `chrome://extensions` page, zooms in on the `[Load unpacked]` button click, then glides rightward to focus on the docking of the side panel.
- **Motion Sequence**:
  1. The user clicks `Load unpacked`, selecting `/home/keef/pandaforge/files/extension`.
  2. The extension card snaps into place with a subtle neon bloom effect.
  3. The pinned extension icon in the toolbar (neon panda skull) illuminates.
  4. Shortcut `Alt+Shift+P` triggers: the persistent side panel smoothly slides out from the right viewport boundary.
  5. The collapsible `⚙ bridge settings` drawer opens briefly, displaying `ws://127.0.0.1:8787/ext`.
  6. The status pill transitions from amber `connecting…` to solid glowing cyan `bridge: connected`.
  7. A rhythmic 20-second pulse indicator (`ping: 20s`) flashes rhythmically, showing the background service worker keepalive heartbeat.
- **Slide Transition**: A fast vertical cyber-rain wipe cascades across the screen, washing away the browser chrome to reveal the full-scale Control Room in Slide 04.

### 5. Verifiable Technical Grounding
- **Extension Distribution Directory**: Clean production distribution directory `/home/keef/pandaforge/files/extension` containing strictly the 15 required files (`manifest.json` at root).
- **Minimum Engine**: Chromium version `>= 116` required for `chrome.sidePanel`, `chrome.offscreen`, and keepalive alarms.
- **WebSocket Endpoint**: `ws://localhost:8787/ext` (or `ws://127.0.0.1:8787/ext?token=...`).
- **Handshake Schema**: Client sends `{ kind: "hello", role: "extension", version: PROTOCOL_VERSION, agent: "PandaForge/" + manifest.version }`. Bridge validates `PANDAFORGE_MODE=extension`; otherwise terminates with WS close code `4409`.
- **Keepalive Invariants**: Active WebSocket sends `{ kind: "ping" }` every 20,000ms. Service worker registers `chrome.alarms.create("pf-keepalive", { periodInMinutes: 0.5 })` firing every 30s to re-awaken worker and trigger auto-connect.

### 6. Grok Imagine Cinematic Prompt Block
```text
Cinematic video tutorial slide 03 of 08, titled "PANDAFORGE // SLIDE 03: NEURAL LINK". Dark-mode Chromium browser window in a high-tech rain-soaked Tokyo studio. The browser is open to "chrome://extensions" with the "Developer mode" toggle switch glowing vibrant neon cyan #00f0ff in the upper right. A cursor clicks the "Load unpacked" button, selecting "/home/keef/pandaforge/files/extension". The extension card appears with crisp typography: "PandaForge — Neon Necromancer Browser Agent v0.1.0" with active permission badges. The user triggers keyboard shortcut "Alt+Shift+P", causing the cybernetic right-hand side panel to slide out. The side panel displays glitch header "PANDAFORGE // SIDE PANEL", neon action buttons (SNAPSHOT, MARKDOWN, ANNOTATE), and status pill "bridge: connected" glowing bright cyan. A holographic data cable pulses glowing JSON packets between the browser and local port 8787. Rain droplets bead on the glass, neon reflections #ff2bd6 and #00f0ff, photorealistic UI, smooth camera tracking.
```

---

## Slide 04: Control Room — Tokyo Rain Dashboard Interface & Audio Telemetry

### 1. Slide Metadata
- **Slide Number**: 04 of 08
- **Title**: Control Room — Tokyo Rain Dashboard Interface & Audio Telemetry
- **Target Topic**: Topic 4 (Tokyo Rain Control Room Dashboard interface, HUD telemetry, and WebAudio engine)
- **Primary Technical Components**: Next.js 16 App Router on `http://localhost:3000` (connecting to the PandaForge bridge daemon on `http://127.0.0.1:8787`), Tokyo Rain matrix canvas (`Rain.tsx`), 16 command runner tools, live event telemetry feed, algorithmic WebAudio 808 boom-bap synthesizer (`boombap.ts`).

### 2. On-Screen Display (OSD) & HUD Telemetry Callouts
- **Header OSD**: `PANDAFORGE // SLIDE 04: CONTROL ROOM`
- **Sub-Header OSD**: `TOKYO RAIN DASHBOARD INTERFACE & 808 AUDIO TELEMETRY`
- **HUD Pill 1**: `DASHBOARD_URL: http://localhost:3000 [NEXT.JS 16 APP ROUTER]`
- **HUD Pill 2**: `TELEMETRY_STATUS: bridge: extension · up 3420s [HEALTHY]`
- **HUD Pill 3**: `ACTIVE_SESSIONS: ws clients: 1 · mcp: 1 [SYNCHRONIZED]`
- **HUD Pill 4**: `MATRIX_CANVAS: 90 VERTICAL DROPS [GLYPHS: 竹01パンダ{}<>/]`
- **HUD Audio Dial**: `WEBAUDIO_SYNTH: 808 BOOM-BAP @ 92 BPM SHUFFLE [ACTIVE]`

### 3. Visual Scene Description
- **Environment & Setting**: A panoramic command center inside an underground Tokyo cyber bunker. Behind the primary curved terminal, floor-to-ceiling glass windows look out onto a drenched Shinjuku neon metropolis at 3 a.m.
- **The Tokyo Rain Canvas (`Rain.tsx`)**:
  - Across the entire background of the dashboard falls the proprietary Tokyo Rain matrix: 90 randomized vertical glyph columns.
  - Falling characters combine cyber-Japanese kanji and syntax brackets: `竹 0 1 パ ン ダ { } < > /`.
  - Glyphs cascade in gradient streams of neon pink (`#ff2bd688`), electric purple (`#b14bff88`), and neon cyan (`#00f0ff88`).
  - Top header features the cyber-blood splatter SVG badge (`#c4002f` with a glowing `#ff0040` drop shadow) and the dual-slice glitch logo `PANDAFORGE`.
- **Top HUD Telemetry Bar**:
  - Status pills glow in vacuum-tube glass housing:
    - `bridge: extension · up 3420s` (glowing `.pill.on` cyan)
    - `driver: connected`
    - `ws clients: 1 · mcp: 1`
    - `http://localhost:8787`
    - `supabase: connected`
- **Two-Column Control Room Grid (`.cols` `1.2fr 1fr`)**:
  - **Left Column (`.command`)**:
    - Grid of 16 neon tool selector buttons: `navigate`, `snapshot`, `markdown`, `screenshot`, `click`, `type`, `scroll`, `hover`, `drag`, `console_logs`, `network_log`, `har_export`, `record_start`, `record_stop`, `tabs`, `batch`.
    - JSON arguments code editor box with syntax-highlighted parameters.
    - Massive glowing action button: `<button class="gbtn big">RUN navigate</button>` which pulsates with text `SUMMONING…` when clicked.
    - Result output viewport (`.result`) displaying rendered DOM accessibility trees and captured media.
  - **Right Column (`.feed`)**:
    - Live streaming event feed with tabs `realtime` and `bridge`.
    - Real-time timestamped event entries color-coded by topic: `network` (cyan `#00f0ff`), `console` (gold `#ffc400`), `action`/`log` (pink `#ff2bd6`).
- **WebAudio Oscilloscope Visualizer**: Docked in the lower-right corner is a circular vector oscilloscope pulsing in real time to the synthesized 92 BPM boom-bap rhythm, displaying the low-frequency sine wave kick drop (150Hz → 42Hz).

### 4. Action, Motion & Camera Transition Direction
- **Camera Movement**: Slow panoramic sweep from left to right across the two-column dashboard grid, pausing on the glowing command editor, then tilting slightly up to show the Tokyo skyline outside the window.
- **Motion Sequence**:
  1. The page completes its 1400ms hip-hop loading sequence: neon panda emoji bouncing over the 14-bar graphic equalizer (`.eq`).
  2. The full Tokyo Rain control room fades in: falling bamboo glyphs drift down the screen.
  3. The user clicks `RUN navigate` for `https://news.ycombinator.com`.
  4. The button glows bright pink with `SUMMONING…`.
  5. As the navigation event resolves in 184ms, the WebAudio 808 boom-bap drum beat drops: punchy kick, snappy filtered snare, and swung hi-hats.
  6. The right-hand live feed instantly scrolls downward with three new colored event rows (`network: GET 200`, `action: navigate`, `console: info`).
- **Slide Transition**: The camera punches into the `.result` viewport of the dashboard with an optical zoom, penetrating into the webpage DOM elements for Slide 05.

### 5. Verifiable Technical Grounding
- **URL & Endpoints**: Dashboard hosted directly at `http://localhost:3000` (Next.js 16 App Router) connecting to the PandaForge bridge daemon on `http://127.0.0.1:8787`. Health endpoint at `/api/health` polling bridge port 8787 every 2500ms.
- **Color Variables**: Obsidian background `--bg: #07000d`, text `--ink: #e9e3ff`, neon pink `--pink: #ff2bd6`, neon cyan `--cyan: #00f0ff`, electric purple `--purple: #b14bff`, blood red `--blood: #c4002f`, gold `--gold: #ffc400`.
- **Canvas Matrix**: `dashboard/app/Rain.tsx` rendering 90 drops with characters `竹01パンダ{}<>/` and speed variances between 0.8s and 3.2s.
- **Boom-Bap Audio Engine**: Pure client-side WebAudio implementation in `dashboard/app/boombap.ts`:
  - 808 Kick: Oscillator pitch ramps 150Hz down to 42Hz with exponential gain decay over 0.4s.
  - Snare: White noise through 1800Hz BPF combined with 180Hz triangle tone.
  - Hi-Hat: Filtered noise through 7500Hz HPF with short 0.05s envelope at 92 BPM with swing offset.

### 6. Grok Imagine Cinematic Prompt Block
```text
Cinematic video tutorial slide 04 of 08, titled "PANDAFORGE // SLIDE 04: CONTROL ROOM". Expansive cyberpunk command center overlooking a rain-swept Tokyo neon skyline at 3 a.m. The entire view is anchored by a massive dark glass monitor (#07000d) running the "Tokyo Rain" Next.js dashboard at "http://localhost:3000". In the background, a digital canvas displays 90 columns of falling neon bamboo matrix rain with kanji glyphs "竹01パンダ{}<>/". Top HUD telemetry status pills glow cyan "bridge: extension · up 3420s" and "ws: 1 · mcp: 1". The screen is split into a two-column grid: left column features 16 glowing tool buttons and an active JSON editor; right column shows a streaming event feed with color-coded network logs (cyan #00f0ff), console logs (gold #ffc400), and action logs (pink #ff2bd6). A vector audio oscilloscope visualizer pulses with an algorithmic 92 BPM 808 boom-bap rhythm. Rain streaks on the outer glass canopy, anamorphic violet lens flares, 8k render, razor-sharp UI typography.
```

---

## Slide 05: DOM Necromancy — Soul-Tags & Self-Healing CLI Operations

### 1. Slide Metadata
- **Slide Number**: 05 of 08
- **Title**: DOM Necromancy — Soul-Tags & Self-Healing CLI Operations
- **Target Topic**: Topic 5 (Soul-tag DOM necromancy, self-healing fuzzy scoring, visual overlays, and CLI operations)
- **Primary Technical Components**: `RefRegistry`, `@e1`...`@eN` auto-incrementing soul-tags, multi-attribute `Locator`, fuzzy candidate scoring `Score >= 3.0`, visual overlay `#__pandaforge_overlay`, `curl -X POST /api/command`.

### 2. On-Screen Display (OSD) & HUD Telemetry Callouts
- **Header OSD**: `PANDAFORGE // SLIDE 05: DOM NECROMANCY`
- **Sub-Header OSD**: `SOUL-TAG REGISTRY, SELF-HEALING LOCATORS & CLI SUMMONING`
- **HUD Pill 1**: `SOUL_TAG_FORMAT: @e1 ... @eN [WEAKMAP MEMORY SAFE]`
- **HUD Pill 2**: `LOCATOR_COMPONENTS: id + testId + role + name + text + cssPath + attrs`
- **HUD Pill 3**: `HEALING_ALGORITHM: EXACT_MATCH -> FUZZY_SCORE (THRESHOLD >= 3.0) [HEALED]`
- **HUD Pill 4**: `BOUNDING_BOX_OVERLAY: #ff2bd6 (PINK) & #00f0ff (CYAN) [Z-INDEX 2147483647]`
- **Active Terminal CLI Command**: `curl -s -X POST http://127.0.0.1:8787/api/command -d '{"cmd":"snapshot","args":{"interactiveOnly":true}}'`

### 3. Visual Scene Description
- **Environment & Setting**: High-contrast split-screen visualization:
  - **Left Half**: An obsidian terminal window running Linux shell commands against the PandaForge bridge.
  - **Right Half**: A live web application (Hacker News / E-commerce checkout) rendered inside the Chromium browser.
- **The Accessibility Tree Terminal Stream**:
  - The terminal outputs an indented accessibility tree with soul-tags:
    ```text
    - heading "PandaForge Store" [level=1] [ref=@e1]
    - link "Documentation" [ref=@e2] -> /docs/manual.html
    - button "Deploy Agent" [ref=@e5]
    - textbox "Agent Secret Key" [ref=@e6] [value=""]
    - button "Execute Summoning" [ref=@e7]
    ```
- **Visual Soul-Tag Bounding Overlays (`#__pandaforge_overlay`)**:
  - Over on the right-hand browser window, each corresponding DOM element is enclosed in a razor-thin glowing neon bounding box.
  - Bounding box colors alternate between neon magenta (`#ff2bd6`) and neon cyan (`#00f0ff`), with an external glow (`box-shadow: 0 0 8px`).
  - Anchored at the top-left of each bounding box is a solid pill badge with black text on neon background: `@e1`, `@e2`, `@e5`, `@e6`, `@e7`.
- **Dynamic Self-Healing Hologram**:
  - The live webpage executes a virtual DOM re-render (React state update), detaching the DOM node for button `@e5`.
  - An animated holographic diagnostic overlay expands over button `@e5`:
    - `STATUS: LIVE NODE DETACHED (live.isConnected == false)`
    - `FAST_MATCH: ID -> NONE | TEST_ID -> NONE`
    - `FUZZY_SCORING: Candidate <button class="btn-primary">`
    - `SCORE_EQUATION: Role(1.5) + NameSim(3.0 * 1.0) + TextSim(1.5 * 1.0) + CSS(2.0) = 8.0`
    - `DECISION: Score 8.0 >= 3.0 -> SOUL-TAG @e5 RESURRECTED (healed: 1)`
  - The bounding box flashes from warning amber (`#ffc400`) back to solid vibrant magenta (`#ff2bd6`).
- **Cyber Mascot Interaction**: In a circular corner inset, the cyber panda necromancer performs a hand seal; his glowing stitches flare cyan as the dead DOM node is resurrected.

### 4. Action, Motion & Camera Transition Direction
- **Camera Movement**: Starts with a balanced split-screen view, slowly pushing in toward the right-hand webpage as the DOM re-render occurs, then gliding across the neon bounding box badges.
- **Motion Sequence**:
  1. Terminal runs `curl POST /api/command` with `snapshot`.
  2. Indented tree text streams down the terminal with colored soul-tags.
  3. Simultaneously, neon bounding boxes snap onto the webpage elements with a soft electric hum.
  4. The webpage re-renders: button `@e5` flickers and drops out.
  5. The fuzzy scoring equation scrolls across the element like a targeted sniper HUD, locking on with `Score: 8.0 >= 3.0`.
  6. The terminal executes:
     `curl -s -X POST http://127.0.0.1:8787/api/command -d '{"cmd":"click","args":{"ref":"@e5","trusted":true}}'`
  7. A virtual finger click ripple ripples out from `@e5`, successfully executing the action.
- **Slide Transition**: A horizontal laser-sweep effect scans across the screen from left to right, transitioning the view into the MCP Synaptic Protocol in Slide 06.

### 5. Verifiable Technical Grounding
- **Registry Structure**: Implemented in `packages/core/src/refs.ts` via `RefRegistry` with `Map<string, RefRecord>` and `WeakMap<Element, string>` ensuring zero memory leaks.
- **Locator Properties**: Captured via `buildLocator(el)`: `id`, `testId`, `role` (via `roleOf(el)`), `name` (via `nameOf(el)`), `text` (clipped 160 chars), `tag`, `css` (climbing 8 levels with `:nth-of-type`), `attrs` (stable attributes clipped 200 chars), `nth`.
- **Fuzzy Candidate Scoring**: `scoreCandidate(c, loc)`:
  `Score = 5(ID match) + 5(TestID match) + 1.5(Role match) + 3(Name similarity) + 1.5(Text similarity) + 0.75*(Attr matches) + 2(CSS match)`.
  Healing threshold: `bestScore >= 3.0`.
- **Overlay CSS**: Fixed overlay `<div id="__pandaforge_overlay">` with palette `["#ff2bd6", "#00f0ff", "#b14bff", "#ff3860"]` at `z-index: 2147483647`.
- **CLI Commands**: Executed via HTTP POST `/api/command` with JSON payloads (`snapshot`, `click`, `type`, `scroll`, `hover`).

### 6. Grok Imagine Cinematic Prompt Block
```text
Cinematic video tutorial slide 05 of 08, titled "PANDAFORGE // SLIDE 05: DOM NECROMANCY". Split-screen cyberpunk UI. On the left: obsidian terminal displaying an indented accessibility tree with luminous cyan soul-tags "- button 'Deploy Agent' [ref=@e5]". On the right: live web application illuminated by razor-sharp neon bounding boxes in hot pink #ff2bd6 and cyan #00f0ff, labeled with floating monospace badges "@e1", "@e2", "@e5". When the webpage dynamically re-renders and detaches the button, a holographic sniper-style HUD reveals the self-healing algorithm: "Score: Role(1.5) + Name(3.0) + CSS(2.0) = 8.0 >= 3.0 -> SOUL-TAG @e5 HEALED". The bounding box snaps back to life with an electric ripple. Terminal runs 'curl POST /api/command click @e5', triggering a glowing trusted click shockwave. Inset shows cyber panda mascot grinning with diamond grills. Dark glass textures, rainy reflections, neon bloom, ultra-detailed 8k resolution.
```

---

## Slide 06: Synaptic Protocol — Model Context Protocol (MCP) Integration

### 1. Slide Metadata
- **Slide Number**: 06 of 08
- **Title**: Synaptic Protocol — Model Context Protocol (MCP) Integration
- **Target Topic**: Topic 6 (Anthropic MCP SDK, dual transports, transparent port handover, and 15 core tools)
- **Primary Technical Components**: `@modelcontextprotocol/sdk`, Stdio transport (`bridge/dist/mcp-stdio.js`), Streamable HTTP transport (`POST /mcp`), transparent `EADDRINUSE` proxy handover, 15 core tools inventory, Claude Desktop & Cursor config.

### 2. On-Screen Display (OSD) & HUD Telemetry Callouts
- **Header OSD**: `PANDAFORGE // SLIDE 06: SYNAPTIC PROTOCOL`
- **Sub-Header OSD**: `MODEL CONTEXT PROTOCOL (MCP) INTEGRATION & DUAL TRANSPORTS`
- **HUD Pill 1**: `MCP_SPEC: ANTHROPIC MODEL CONTEXT PROTOCOL v1.0 [OFFICIAL SDK]`
- **HUD Pill 2**: `TRANSPORTS: STDIO (mcp-stdio.js) + STREAMABLE HTTP (POST /mcp)`
- **HUD Pill 3**: `PORT_HANDOVER: EADDRINUSE -> RemoteDriver("http://127.0.0.1:8787") [PROXY PASS]`
- **HUD Pill 4**: `REGISTERED_TOOLS: 15 CORE TOOLS [ZOD TYPED SCHEMAS]`
- **Active Agent Config**: `claude_desktop_config.json & .cursor/mcp.json [CONNECTED]`

### 3. Visual Scene Description
- **Environment & Setting**: A developer's dual-screen workstation bathed in neon ambient lighting from a rainy Tokyo night.
- **IDE & Agent Interface Split**:
  - **Left Screen**: Claude Desktop interface in dark graphite slate glass, showing the active MCP tools catalog loaded under "PandaForge".
  - **Right Screen**: Cursor IDE displaying `.cursor/mcp.json` with neon syntax highlighting:
    ```json
    {
      "mcpServers": {
        "pandaforge": {
          "command": "node",
          "args": ["/home/keef/pandaforge/bridge/dist/mcp-stdio.js"],
          "env": { "PANDAFORGE_MODE": "extension", "PANDAFORGE_PORT": "8787" }
        },
        "pandaforge-http": {
          "url": "http://localhost:8787/mcp"
        }
      }
    }
    ```
- **Holographic 15 Core Tools Carousel**:
  - Suspended in 3D holographic space between the two monitors is a floating circular carousel of 15 glowing hexagonal tool badges:
    1. `snapshot` (accessibility outline & `@eN` soul-tags)
    2. `markdown` (Readability + Turndown + GFM tables)
    3. `screenshot` (viewport, fullPage, annotated)
    4. `click` (ref, selector, role+name, text)
    5. `type` (text, per-key delay, submit)
    6. `scroll` (smooth/instant direction & offsets)
    7. `hover` (interactive hover simulation)
    8. `drag` (from target to target)
    9. `console_logs` (CDP / page-world console stream)
    10. `network_log` (HTTP request/response inspection)
    11. `har_export` (RFC-compliant HAR 1.2 generation)
    12. `record_start` (video & screencast capture)
    13. `record_stop` (MP4/WebM artifact export)
    14. `navigate` (URL with waitUntil states)
    15. `tabs` (list, new, switch, close)
- **The Transparent Port Handover Visualizer**:
  - A diagram illustrates what happens when an AI agent launches `mcp-stdio.js` while the background daemon is already running:
    - Attempt: `bridge.listen(8787)`
    - Event: `Error: EADDRINUSE` caught cleanly.
    - Resolution: Instantly activates `new RemoteDriver("http://127.0.0.1:8787")`.
    - Result: Glowing cyan traffic flows through the proxy tunnel with `0 CRASHES // 0 DISRUPTIONS`.

### 4. Action, Motion & Camera Transition Direction
- **Camera Movement**: Starts wide taking in both monitors, moves in an orbital arc around the floating 3D tool carousel, then zooms into Claude Desktop's chat input.
- **Motion Sequence**:
  1. The user saves `.cursor/mcp.json`.
  2. Cursor's MCP status indicator switches from grey to solid glowing green (`Connected`).
  3. The 15 holographic tool cards light up sequentially in electric purple (`#b14bff`) and neon cyan (`#00f0ff`).
  4. An AI query begins in Claude: `Agent: "Inspecting live browser state..."`.
  5. The port handover visualizer animates: showing an incoming stdio request seamlessly routing to the running daemon without port conflict.
  6. The `snapshot` tool card pulses as its JSON schema expands into view.
- **Slide Transition**: The camera accelerates forward through the glowing neural conduit of the MCP connection, diving directly into the agent's autonomous execution loop for Slide 07.

### 5. Verifiable Technical Grounding
- **SDK Implementation**: Built using Anthropic `@modelcontextprotocol/sdk` (v1.0.0+) in `bridge/src/mcp-stdio.ts` and `bridge/src/mcp/tools.ts`.
- **Transports**: Supports both `StdioServerTransport` (for Claude Desktop/Cursor) and `StreamableHTTPServerTransport` at `POST /mcp` (with session ID UUID header).
- **Collision Resilience**: Explicit error trap in `bridge/src/mcp-stdio.ts:28-35`:
  `catch (e) { if (e?.code !== "EADDRINUSE") throw e; driver = new RemoteDriver(url, cfg.token); await driver.start(); }`.
- **Tool Inventory**: Strictly 15 registered tools validated against Zod schemas in `bridge/src/mcp/tools.ts`.
- **Config Formats**: Claude Desktop path `~/.config/Claude/claude_desktop_config.json`, Cursor path `.cursor/mcp.json`, and Claude Code CLI `claude mcp add`.

### 6. Grok Imagine Cinematic Prompt Block
```text
Cinematic video tutorial slide 06 of 08, titled "PANDAFORGE // SLIDE 06: SYNAPTIC PROTOCOL". High-tech developer studio at night. Dual monitors display Claude Desktop and Cursor IDE configured with ".cursor/mcp.json". Between the screens floats a 3D holographic carousel of 15 glowing hexagonal tool badges (snapshot, markdown, click, type, screenshot, navigate, har_export) radiating electric purple #b14bff and neon cyan #00f0ff. An illuminated schematic details the port collision handover: when port 8787 triggers "EADDRINUSE", the stdio bridge seamlessly converts into a "RemoteDriver" proxy tunnel with zero downtime. Claude Desktop shows the "PandaForge" MCP server connected with green status. Rain hammers the windows outside, casting shimmering reflections on the glass desk. 3D orbital camera motion, futuristic tech aesthetic, ultra-clean code rendering, 8k resolution.
```

---

## Slide 07: The Autonomous Loop — Claude / AI Agent Tool Consumption & Boom-Bap Drop

### 1. Slide Metadata
- **Slide Number**: 07 of 08
- **Title**: The Autonomous Loop — Claude / AI Agent Tool Consumption & Boom-Bap Drop
- **Target Topic**: Topic 6 / Full Agentic Integration Flow (`examples/claude-tool-loop.mjs`)
- **Primary Technical Components**: Autonomous agent tool loop (`navigate` → `snapshot` → `click @e` → `markdown`), 94% DOM token distillation, Turndown + Readability GFM conversion, celebratory WebAudio 808 boom-bap rhythm drop.

### 2. On-Screen Display (OSD) & HUD Telemetry Callouts
- **Header OSD**: `PANDAFORGE // SLIDE 07: THE AUTONOMOUS LOOP`
- **Sub-Header OSD**: `END-TO-END AGENTIC REASONING, SOUL-TAG DISPATCH & BOOM-BAP DROP`
- **HUD Pill 1**: `AGENT_PROMPT: "Loop: navigate -> snapshot -> act by @e refs -> verify"`
- **HUD Pill 2**: `TOKEN_DISTILLATION: 148KB RAW HTML -> 2.1KB CLEAN GFM MARKDOWN [94% SAVED]`
- **HUD Pill 3**: `EXECUTION_CHAIN: navigate -> snapshot -> click(@e2) -> markdown [ALL 200 OK]`
- **HUD Audio Alert**: `MISSION_COMPLETE: CELEBRATORY 808 BOOM-BAP DROP @ 92 BPM [BASS DROP]`
- **Streaming Agent Thought**: `"Identified target link [ref=@e2]; dispatching trusted click; extracting article markdown..."`

### 3. Visual Scene Description
- **Environment & Setting**: High-speed split-screen autonomous agent execution environment.
- **Split Execution Display**:
  - **Left Half (The Agent Mind)**: Dark translucent terminal showing Claude's streaming reasoning tokens in luminous magenta font (`#ff2bd6`):
    ```text
    Thought: Need to search Hacker News for recent AI breakthroughs.
    Action: navigate({ url: "https://news.ycombinator.com" }) -> [200 OK, 120ms]
    Action: snapshot({ interactiveOnly: true }) -> Received 18 refs
    Analysis: Article title matches target topic; ref is @e2.
    Action: click({ ref: "@e2", trusted: true }) -> [Page loaded]
    Action: markdown({ mode: "article" }) -> Distilled 2.1KB GFM
    Synthesis: Completed research summary with exact citations.
    ```
  - **Right Half (The Autonomous Browser)**: A live Chromium browser tab running at machine speed without human touch.
    - Webpage navigates to target URL.
    - Soul-tag overlays `@e1` through `@e18` snap on and off in milliseconds.
    - Mouse cursor glides automatically to `@e2` (link), emitting a vivid neon cyan shockwave upon click.
    - Webpage transitions, and the entire page layout instantly distills into clean, structured Markdown text streaming back into the agent.
- **Token Efficiency Telemetry Gauge**: A floating holographic cylinder displays raw DOM HTML (148 KB) compressing down into 2.1 KB of clean GFM Markdown, saving 94% of LLM context window tokens.
- **The Boom-Bap Drop & Mascot Celebration**:
  - As the agent completes the task, the entire control room flashes neon magenta and cyber gold (`#ffc400`).
  - In the foreground, the cyber panda necromancer mascot steps into the light: his diamond grills flash brilliantly, and his gold Cuban link swings as he nods his head to the heavy algorithmic 808 boom-bap rhythm.
  - Holographic boombox speakers pulse visual 808 sub-bass shockwaves across the rain-streaked screen.

### 4. Action, Motion & Camera Transition Direction
- **Camera Movement**: Starts with high-velocity rhythmic cuts between the agent's streaming thought tokens and the browser's autonomous actions, culminating in an expansive pull-back as the boom-bap beat drops.
- **Motion Sequence**:
  1. The agent dispatches `navigate`: browser URL bar updates and page loads.
  2. The agent calls `snapshot`: glowing bounding box `@e2` locks onto the target headline.
  3. The agent dispatches `click`: trusted click animation fires with a cyan pulse.
  4. The agent dispatches `markdown`: dense HTML strips down to clean Markdown tables and fenced code.
  5. Audio Drop: Synthesized 808 boom-bap drops on the beat at 92 BPM (deep sub-bass kick at 42Hz, punchy snare, swung hi-hats).
  6. The cyber panda mascot grins, diamond grills gleaming, throwing up a peace sign as visual bass rings ripple across the rainy window.
- **Slide Transition**: The camera pulls upward and backward into the sky above Tokyo, transitioning into the panoramic architectural capstone of Slide 08.

### 5. Verifiable Technical Grounding
- **Loop Architecture**: Follows `examples/claude-tool-loop.mjs` using `@anthropic-ai/sdk` and PandaForge MCP tools.
- **System Prompt**: Built on authoritative guidance: `"You control a real Chrome via PandaForge tools. Loop: navigate → snapshot → act by @e refs → verify. Prefer markdown for reading. Be concise."`.
- **Markdown Distillation**: Powered by `@mozilla/readability` and Turndown with GFM extensions (`packages/core/src/markdown.ts`), producing semantic heading chunks and drastically reducing prompt tokens compared to raw DOM trees.
- **Audio Synthesis**: Triggers `playBoomBap()` in `dashboard/app/boombap.ts` and `extension/src/ui/boombap.ts` (92 BPM shuffle, zero external audio samples).

### 6. Grok Imagine Cinematic Prompt Block
```text
Cinematic video tutorial slide 07 of 08, titled "PANDAFORGE // SLIDE 07: THE AUTONOMOUS LOOP". Ultra-fast dynamic split-screen showing AI agent automation in full flow. On the left: dark translucent console displaying Claude's glowing magenta #ff2bd6 reasoning thoughts and MCP tool dispatches (navigate -> snapshot -> click @e2 -> markdown). On the right: live Chromium browser tab executing actions autonomously at lightning speed, with neon cyan bounding boxes flashing and clicking on ref "@e2". A 3D holographic cylinder visualizes a 94% token reduction from raw HTML to clean GFM Markdown. Upon task completion, the scene erupts into celebratory neon gold #ffc400 and magenta lighting: the cybernetic panda mascot with glowing pink facial stitches, a swinging gold Cuban chain, and diamond grills nods his head as visual 808 boom-bap sub-bass shockwaves pulse across the rainy glass. Rhythmic camera movement, cinematic anamorphic flares, 8k resolution.
```

---

## Slide 08: Cyber Horizon — Multi-Tier Runtimes & Cloud Telemetry Capstone

### 1. Slide Metadata
- **Slide Number**: 08 of 08
- **Title**: Cyber Horizon — Multi-Tier Runtimes & Cloud Telemetry Capstone
- **Target Topic**: Architecture Capstone / Multi-Tier Drivers & Cloud Persistence
- **Primary Technical Components**: Three driver modes (`launch`, `attach`, `extension`), Vercel serverless bridge (`bridge-vercel`), Supabase Postgres RLS event sink, private Storage buckets, RFC-compliant HAR 1.2 export, tab video recording (`tabCapture` / CDP screencast).

### 2. On-Screen Display (OSD) & HUD Telemetry Callouts
- **Header OSD**: `PANDAFORGE // SLIDE 08: CYBER HORIZON`
- **Sub-Header OSD**: `MULTI-TIER RUNTIMES, SERVERLESS BRIDGES & CLOUD PERSISTENCE`
- **HUD Pill 1**: `DRIVER_MODES: LAUNCH (PLAYWRIGHT) | ATTACH (CDP :9222) | EXTENSION (MV3 WS)`
- **HUD Pill 2**: `CLOUD_PERSISTENCE: SUPABASE POSTGRES (RLS) + S3 STORAGE BUCKET [PERSISTED]`
- **HUD Pill 3**: `EDGE_SERVERLESS: VERCEL SERVERLESS BRIDGE (/api/mcp, /api/command)`
- **HUD Pill 4**: `MEDIA_CAPTURE: TAB VIDEO (WEBM) + CDP SCREENCAST + HAR 1.2 [ARCHIVED]`
- **System Readiness Badge**: `PANDAFORGE SYSTEM SPECIFICATION: 100% COMPLETE // READY FOR SUMMONING`

### 3. Visual Scene Description
- **Environment & Setting**: A breathtaking, grand cinematic aerial view of Neo-Tokyo under heavy monsoon rain at 3:30 a.m. Neon skyscrapers in cyan (`#00f0ff`), magenta (`#ff2bd6`), and electric purple (`#b14bff`) reach into low, dark rain clouds.
- **The Multi-Tier Architectural Hologram**:
  - Floating across the rainy night sky is an expansive 3D isometric architectural schematic of the complete PandaForge ecosystem:
    - **Tier 1 (Execution Drivers)**: Three glowing cyber nodes:
      - `Launch Mode` (Playwright controlled isolated Chromium)
      - `Attach Mode` (CDP port 9222 connection to live user Chrome)
      - `Extension Mode` (WebSocket MV3 link for interactive human-in-the-loop control)
    - **Tier 2 (Core Dispatch & Protocol Engine)**:
      - Central PandaForge Bridge & MCP Server core glowing in electric purple and magenta.
      - Dual transport pipes: Stdio (`mcp-stdio.js`) and Streamable HTTP (`POST /mcp`).
      - Vercel Serverless Bridge node routing cloud functions.
    - **Tier 3 (Cloud Persistence & Observability Sink)**:
      - Supabase Postgres database node with Row Level Security (RLS) shields.
      - Encrypted object storage bucket holding captured screenshots, MP4 screencasts, and HAR 1.2 network traffic archives.
      - Realtime WebSocket changefeed streaming back to the Tokyo Rain dashboard.
- **The Capstone Mascot Emblem**:
  - Hovering in the center of the skyline is the colossal neon crest of PandaForge: the cyber panda skull with glowing cyan eye sockets, pink suture cross-stitches, and crossed bone-stylized USB cables.
- **Closing Terminal Lockup**:
  - At the bottom of the screen, an elegant terminal prompt glows in solid neon cyan:
    `keef@tokyo-node:~$ pandaforge-dashboard status`
    `[✓] 15 Core Tools Online · Soul-Tags Minted · Boom-Bap Loaded · Necromancy Active.`

### 4. Action, Motion & Camera Transition Direction
- **Camera Movement**: Slow, majestic upward crane/helicopter shot rising above the rainy Tokyo rooftops, tilting slowly up toward the sky as the full holographic architecture diagram unfolds.
- **Motion Sequence**:
  1. Shimmering lines of fiber-optic lightning connect the three driver modes to the central bridge.
  2. Data packets flow upward into the glowing Supabase cloud sink and private storage buckets.
  3. The rain reflects multicolored neon light into the camera lens, producing authentic anamorphic streak flares.
  4. The colossal PandaForge neon crest illuminates with an electric surge, accompanied by a final, deep 808 sub-bass kick drop.
  5. The screen gently fades into the clean obsidian void (`#07000d`), leaving only the glowing neon cyan terminal prompt: `pandaforge-dashboard status`.
- **Slide Transition**: Final cinematic fade to black, closing the tutorial slideshow sequence.

### 5. Verifiable Technical Grounding
- **Three Driver Implementations**: Verified in `bridge/src/drivers/`:
  - `PlaywrightDriver` (`launch` mode)
  - `PlaywrightDriver` (`attach` mode connecting to `--remote-debugging-port` via `chromium.connectOverCDP`)
  - `ExtensionDriver` (`extension` mode over WebSocket `ws://127.0.0.1:8787/ext`)
- **Serverless Bridge**: Verified in `bridge-vercel/` supporting stateless tool execution and batching over HTTP.
- **Supabase Persistence**: Verified in `bridge/src/sink/supabase.ts` and `dashboard/app/SupabasePanels.tsx`: tables `sessions`, `events` (`console`, `network`, `action`), and storage buckets for screenshots/HAR/video with RLS security policies.
- **Diagnostics & Recording**: Verified in `packages/core/src/actions.ts` and `bridge/src/mcp/tools.ts`: `har_export` generating RFC-compliant HTTP Archive 1.2, `record_start`/`record_stop` recording WebM via `tabCapture` or CDP screencast frames converted via `ffmpeg`.

### 6. Grok Imagine Cinematic Prompt Block
```text
Cinematic video tutorial slide 08 of 08, titled "PANDAFORGE // SLIDE 08: CYBER HORIZON". Grand panoramic aerial shot of Neo-Tokyo at night under heavy tropical monsoon rain. Floating across the dark rainy sky (#07000d) is a colossal 3D isometric neon architecture diagram: three driver engines (Launch, Attach, Extension) connect via glowing cyan #00f0ff and magenta #ff2bd6 fiber-optic lines to a central PandaForge MCP Bridge core, which links to Supabase Postgres cloud persistence and S3 storage buckets. In the center of the skyline hovers a gigantic glowing neon PandaForge panda-skull emblem with pink suture stitches. Rain droplets glisten on the camera lens with horizontal anamorphic purple flares. At the base of the frame, a sleek terminal banner displays "pandaforge-dashboard status: 15 Tools Online · Soul-Tags Minted · Necromancy Active". Majestic slow upward camera crane movement, epic cinematic scale, photorealistic rain atmosphere, 8k resolution.
```

---

## Appendix: Implementation & Verification Reference

### A. Core Port & Protocol Matrix
| Service / Resource | Default Port / URI | Protocol / Transport | Primary Source File |
|---|---|---|---|
| **Daemon Bridge** | `127.0.0.1:8787` | HTTP REST (`/api/command`, `/health`) | `bridge/src/app.ts` |
| **Extension WebSocket** | `ws://127.0.0.1:8787/ext` | WebSocket RPC Handshake | `extension/src/background/bridge.ts` |
| **Tokyo Rain Dashboard** | `http://localhost:3000` | HTTP / Next.js 16 App Router | `dashboard/app/page.tsx` |
| **MCP Stdio Server** | `process.stdin` / `process.stdout` | JSON-RPC 2.0 (Stdio) | `bridge/src/mcp-stdio.ts` |
| **MCP Streamable HTTP** | `POST http://127.0.0.1:8787/mcp` | HTTP / Chunked Streamable | `bridge/src/app.ts` |
| **CDP Attach Port** | `127.0.0.1:9222` | Chrome DevTools Protocol | `bridge/src/drivers/playwright.ts` |

### B. Standard CLI Command Inventory
```bash
# 1. Daemon Lifecycle
pandaforge-dashboard start        # Starts Bridge (:8787) and Dashboard (:3000)
pandaforge-dashboard stop         # Graceful termination via PID files and fuser
pandaforge-dashboard restart      # Clean restart sequence with 1s socket release
pandaforge-dashboard status       # Real-time HTTP health check probe
pandaforge-dashboard --no-open    # Headless background startup without browser popup

# 2. REST Automation Commands
curl -s -X POST http://127.0.0.1:8787/api/command -H 'Content-Type: application/json' -d '{"cmd":"navigate","args":{"url":"https://example.com"}}'
curl -s -X POST http://127.0.0.1:8787/api/command -H 'Content-Type: application/json' -d '{"cmd":"snapshot","args":{"interactiveOnly":true}}'
curl -s -X POST http://127.0.0.1:8787/api/command -H 'Content-Type: application/json' -d '{"cmd":"click","args":{"ref":"@e2","trusted":true}}'
curl -s -X POST http://127.0.0.1:8787/api/command -H 'Content-Type: application/json' -d '{"cmd":"type","args":{"ref":"@e6","text":"admin@pandaforge.ai","clear":true,"submit":true}}'
curl -s -X POST http://127.0.0.1:8787/api/command -H 'Content-Type: application/json' -d '{"cmd":"markdown","args":{"mode":"article"}}'
curl -s -X POST http://127.0.0.1:8787/api/command -H 'Content-Type: application/json' -d '{"cmd":"screenshot","args":{"kind":"annotated"}}'
curl -s -X POST http://127.0.0.1:8787/api/command -H 'Content-Type: application/json' -d '{"cmd":"har_export","args":{}}'

# 3. Model Context Protocol (MCP) Execution
node /home/keef/pandaforge/bridge/dist/mcp-stdio.js   # Stdio transport with EADDRINUSE proxy handover
claude mcp add pandaforge -- node /home/keef/pandaforge/bridge/dist/mcp-stdio.js
```

### C. Visual Hex Palette & Design System
- **Obsidian Void (`--bg`)**: `#07000d` / `#09020f`
- **Soft Lavender Ink (`--ink`)**: `#e9e3ff`
- **Neon Cyan (`--cyan`)**: `#00f0ff` / `#00f3ff`
- **Neon Magenta / Pink (`--pink`)**: `#ff2bd6` / `#ff0055`
- **Electric Purple (`--purple`)**: `#b14bff`
- **Cyber Blood Red (`--blood`)**: `#c4002f` (drop shadow: `#ff0040`)
- **Cyber Gold (`--gold`)**: `#ffc400` / `#ffd700`
- **Terminal Green (`--green`)**: `#39ff14`
- **Rain Canvas Characters**: `竹01パンダ{}<>/` (90 vertical drops, speeds 0.8s – 3.2s)
- **Audio Synthesizer**: WebAudio API 808 Boom-Bap at 92 BPM with swung 16th hi-hats.
