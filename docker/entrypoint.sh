#!/usr/bin/env bash
# Headed Chromium inside the container? Set PANDAFORGE_HEADLESS=false PANDAFORGE_XVFB=1.
set -euo pipefail
if [[ "${PANDAFORGE_XVFB:-0}" == "1" && "${PANDAFORGE_HEADLESS:-true}" == "false" ]]; then
  exec xvfb-run -a -s "-screen 0 1920x1080x24" "$@"
fi
exec "$@"
