# PandaForge Chrome Extension (Unpacked)

This directory contains the production-ready unpacked Chrome Manifest V3 extension for PandaForge.

## Quick Setup Instructions

1. Open your Chromium-based browser (Chrome, Brave, Edge).
2. Navigate to:
   - Chrome / Chromium: `chrome://extensions`
   - Brave: `brave://extensions`
   - Edge: `edge://extensions`
3. Toggle **Developer mode** ON (top-right corner).
4. Click **Load unpacked** (top-left).
5. Select this exact directory (`files/extension`).
6. Pin the **PandaForge** icon from the Extensions puzzle menu.
7. Open the Side Panel (Alt+Shift+P) and ensure the bridge server is running:
   ```bash
   scripts/start-dashboard.sh
   ```

For complete documentation, see [docs/EXTENSION_SETUP.md](../../docs/EXTENSION_SETUP.md).
