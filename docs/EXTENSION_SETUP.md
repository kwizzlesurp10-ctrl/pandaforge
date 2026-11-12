# PandaForge Chrome MV3 Extension Setup Guide

This guide details the complete installation, configuration, testing, and troubleshooting process for the **PandaForge Chrome Manifest V3 Extension**.

---

## Supported Browsers & System Requirements

- **Google Chrome**: Version 116 or newer (Linux, macOS, Windows)
- **Chromium**: Version 116 or newer
- **Brave Browser**: Version 1.57 or newer
- **Microsoft Edge**: Version 116 or newer

> **Note**: Manifest V3 features required by PandaForge (`sidePanel`, `offscreen`, and 30-second WebSocket keepalive alarms) require browser versions >= 116.

---

## Extension Directory Locations

PandaForge organizes pre-built unpacked extension files into dedicated, clean directories:

| Location | Path | Description |
|---|---|---|
| **Dedicated Package** | `/home/keef/pandaforge/files/extension/` | **Recommended**. Clean, dedicated distribution containing only the 15 runtime files. |
| **Monorepo Build** | `/home/keef/pandaforge/extension/dist/` | Direct build output directory from `npm run build -w extension`. |
| **System Installed** | `~/.local/opt/PandaForge/extension/dist/` | Extracted location when installed via `pandaforge-installer.run`. |

Every valid directory contains `manifest.json` directly at its root.

---

## Step-by-Step Installation

### Step 1: Open the Extensions Management Page
Open your browser and navigate to the extensions manager in your URL bar:
- **Chrome / Chromium**: `chrome://extensions`
- **Brave Browser**: `brave://extensions` (or `chrome://extensions`)
- **Microsoft Edge**: `edge://extensions`

---

### Step 2: Enable Developer Mode
1. In the top-right corner of the Extensions page, locate the **"Developer mode"** toggle switch.
2. Click to toggle it **ON**.
3. Once enabled, the extension developer sub-bar appears displaying three buttons:
   - **Load unpacked**
   - **Pack extension**
   - **Update**

---

### Step 3: Load Unpacked Extension
1. Click the **"Load unpacked"** button in the top-left corner.
2. In the native file selector dialog, navigate to and select:
   ```
   /home/keef/pandaforge/files/extension
   ```
   *(Or `/home/keef/pandaforge/extension/dist`)*
3. Click **Select Folder** (or **Open**).
4. The **PandaForge** extension card will appear immediately in your list:
   - **Name**: `PandaForge — Neon Necromancer Browser Agent`
   - **Version**: `0.1.0`
   - **Status**: Enabled (toggle is switched on)

---

### Step 4: Pin the Extension Icon
1. Click the **Extensions puzzle piece icon** in the top-right corner of the browser toolbar.
2. Locate **PandaForge** in the dropdown menu.
3. Click the **Pin (pushpin)** icon next to PandaForge.
4. The neon panda-skull icon (🐼) will now remain visible on your browser toolbar for instant access.

---

### Step 5: Start the Local Bridge Server
The Chrome extension communicates bidirectionally with the local PandaForge Bridge over WebSockets. Start the bridge using one of the following methods:

**Method A: Using Desktop Shortcut / Launcher Script (Recommended)**
Double-click the **PandaForge Dashboard** desktop shortcut, or execute:
```bash
/home/keef/pandaforge/scripts/start-dashboard.sh
```

**Method B: Direct Node Bridge Process**
```bash
cd /home/keef/pandaforge
PANDAFORGE_MODE=extension node bridge/dist/server.js
```

**Verify Bridge Health:**
Check that the bridge is active and listening on port 8787:
```bash
curl -s http://127.0.0.1:8787/health | jq .
```
Expected response:
```json
{
  "ok": true,
  "service": "pandaforge-bridge",
  "mode": "extension",
  "port": 8787
}
```

---

### Step 6: Verify Connection in Side Panel
1. Click the pinned **PandaForge** icon in your browser toolbar (or press `Alt+Shift+P`).
2. In the action popup, click **"OPEN SIDE PANEL"**.
3. The PandaForge neon sidebar will dock to the right side of the active browser window.
4. Observe the status badges in the header:
   - `bridge: connected` (Cyan/Green status)
   - `cdp: off` (or active tab indicator when attached)
5. **Configuring Custom Bridge URL or Authentication Token**:
   - If connecting to a non-standard bridge port or token-protected bridge, expand **`⚙ bridge settings`**.
   - Set **Bridge URL** to: `ws://localhost:8787/ext`
   - Set **Token** to your `PANDAFORGE_TOKEN` value if authentication is enabled.
   - Click **CONNECT**.

---

### Step 7: Test Browser Automation & Soul-Tags
1. In your main browser tab, navigate to any web application (e.g. `http://localhost:3000` or `https://news.ycombinator.com`).
2. In the PandaForge Side Panel:
   - Click **SNAPSHOT**: Computes the accessibility tree and assigns `@eN` references to elements.
   - Click **ANNOTATE**: Draws neon bounding boxes on the live webpage labeled with their `@eN` tags.
   - Click **MARKDOWN**: Extracts distilled, LLM-optimized Markdown with table preservation.
   - You will hear an algorithmic 808 boom-bap rhythm confirming each successful operation!

---

## Headless & Automated CLI Loading (Playwright / Puppeteer)

For CI/CD or automated test runners, the unpacked extension can be loaded directly into Chromium via command-line flags:

```bash
/usr/bin/chromium \
  --disable-extensions-except=/home/keef/pandaforge/files/extension \
  --load-extension=/home/keef/pandaforge/files/extension \
  --no-first-run \
  --no-default-browser-check \
  https://example.com
```

### In Playwright (`Node.js`):
```javascript
import { chromium } from "playwright";

const extPath = "/home/keef/pandaforge/files/extension";
const context = await chromium.launchPersistentContext("/tmp/chrome-profile", {
  headless: false,
  args: [
    `--disable-extensions-except=${extPath}`,
    `--load-extension=${extPath}`,
  ],
});
```

---

## Troubleshooting Matrix

| # | Symptom / Error | Probable Cause | Exact Solution |
|---|---|---|---|
| **1** | **"Manifest file is missing or unreadable"** | User selected repository root or `extension/` instead of `files/extension` or `extension/dist` | Select the exact folder containing `manifest.json`. The correct path is `/home/keef/pandaforge/files/extension` or `extension/dist`. |
| **2** | **"Unrecognized manifest_version" or syntax error** | Browser is older than Chrome 116 | Update browser to Chrome/Chromium >= 116 (`chrome://version`). MV3 `sidePanel` and `offscreen` APIs require version 116+. |
| **3** | **Bridge status shows `disconnected`** | 1. Bridge server is not running.<br>2. Port 8787 is occupied by another process.<br>3. Incorrect WebSocket endpoint. | 1. Start bridge with `scripts/start-dashboard.sh`.<br>2. Check `curl http://127.0.0.1:8787/health`.<br>3. Verify endpoint in side panel settings is `ws://localhost:8787/ext` (must include `/ext`). |
| **4** | **"bridge rejected token (4401)"** | Bridge was launched with `PANDAFORGE_TOKEN=secret` and extension sent empty or invalid token | Open Side Panel -> `⚙ bridge settings` -> Enter the matching token in the **Token** field -> Click **CONNECT**. |
| **5** | **"content script did not answer — is this a chrome:// page?"** | User attempted snapshot or command on an internal browser page (`chrome://`, `edge://`, `brave://`, or Chrome Web Store) | Navigate to a standard webpage (`http://` or `https://`). Chromium security policies strictly prohibit content script injection on browser internal origins. |
| **6** | **Top Banner: "PandaForge started debugging this browser"** | Extension attached Chrome DevTools Protocol (`chrome.debugger`) for full-page screenshots, trusted clicks, or HAR export | This is normal Chromium security notification. Do not click Cancel unless you wish to detach CDP. Normal DOM snapshots and synthetic clicks run without CDP. |
| **7** | **"tabCapture unavailable — falling back to CDP screencast"** | `record_start` with `mode: "video"` was invoked via agent API without prior user click on the tab | Chrome requires an explicit user gesture to capture tab audio/video via `MediaRecorder`. Press `Alt+Shift+R` to grant user interaction, or use default CDP screencast mode. |
| **8** | **Extension stops responding after being idle** | Chromium put the MV3 background service worker to sleep | The extension runs an automatic 20-second WebSocket ping and a 30-second alarm (`pf-keepalive`) to awaken the worker. If evicted during prolonged system sleep, clicking the extension icon instantly restores active state. |
