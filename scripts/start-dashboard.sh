#!/usr/bin/env bash
set -euo pipefail

SOURCE_PATH="${BASH_SOURCE[0]}"
while [ -h "${SOURCE_PATH}" ]; do
  DIR="$(cd -P "$(dirname "${SOURCE_PATH}")" >/dev/null 2>&1 && pwd)"
  SOURCE_PATH="$(readlink "${SOURCE_PATH}")"
  [[ "${SOURCE_PATH}" != /* ]] && SOURCE_PATH="${DIR}/${SOURCE_PATH}"
done
SCRIPT_DIR="$(cd -P "$(dirname "${SOURCE_PATH}")" >/dev/null 2>&1 && pwd)"
INSTALL_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

LOG_DIR="${HOME}/.cache/pandaforge"
BRIDGE_PORT="${PANDAFORGE_PORT:-8787}"
DASHBOARD_PORT="${PORT:-3000}"
BRIDGE_URL="http://127.0.0.1:${BRIDGE_PORT}/health"
DASHBOARD_URL="http://localhost:${DASHBOARD_PORT}"
ICON_PATH="${INSTALL_DIR}/extension/dist/icons/icon128.png"

BRIDGE_PID_FILE="${LOG_DIR}/bridge.pid"
DASHBOARD_PID_FILE="${LOG_DIR}/dashboard.pid"

mkdir -p "${LOG_DIR}"

ACTION="${1:-start}"

stop_services() {
  if [[ -f "${BRIDGE_PID_FILE}" ]]; then
    local bpid
    bpid="$(cat "${BRIDGE_PID_FILE}" 2>/dev/null || true)"
    if [[ -n "${bpid}" ]] && kill -0 "${bpid}" 2>/dev/null; then
      kill "${bpid}" 2>/dev/null || true
    fi
    rm -f "${BRIDGE_PID_FILE}"
  fi
  if [[ -f "${DASHBOARD_PID_FILE}" ]]; then
    local dpid
    dpid="$(cat "${DASHBOARD_PID_FILE}" 2>/dev/null || true)"
    if [[ -n "${dpid}" ]] && kill -0 "${dpid}" 2>/dev/null; then
      kill "${dpid}" 2>/dev/null || true
    fi
    rm -f "${DASHBOARD_PID_FILE}"
  fi
  pkill -f "bridge/dist/server.js" 2>/dev/null || true
  pkill -f "dashboard/server.js" 2>/dev/null || true
  fuser -k "${BRIDGE_PORT}/tcp" >/dev/null 2>&1 || true
  fuser -k "${DASHBOARD_PORT}/tcp" >/dev/null 2>&1 || true
}

case "${ACTION}" in
  stop)
    stop_services
    if command -v notify-send >/dev/null 2>&1; then
      notify-send -i "${ICON_PATH}" "PandaForge" "Stopped local Bridge & Dashboard."
    fi
    echo "PandaForge Bridge and Dashboard stopped."
    exit 0
    ;;
  status)
    echo -n "Bridge (:${BRIDGE_PORT}): "
    if curl -sf "${BRIDGE_URL}" >/dev/null 2>&1; then
      echo "ONLINE"
    else
      echo "OFFLINE"
    fi
    echo -n "Dashboard (:${DASHBOARD_PORT}): "
    if curl -sf "http://127.0.0.1:${DASHBOARD_PORT}" >/dev/null 2>&1; then
      echo "ONLINE (${DASHBOARD_URL})"
    else
      echo "OFFLINE"
    fi
    exit 0
    ;;
  restart)
    stop_services
    sleep 1
    ;;
esac

# 1. Start Bridge daemon if not already listening on 127.0.0.1:8787
if ! curl -sf "${BRIDGE_URL}" >/dev/null 2>&1; then
  setsid nohup env PANDAFORGE_MODE=extension PANDAFORGE_PORT="${BRIDGE_PORT}" \
    /usr/bin/env node "${INSTALL_DIR}/bridge/dist/server.js" \
    >"${LOG_DIR}/bridge.log" 2>&1 </dev/null &
  echo $! > "${BRIDGE_PID_FILE}"

  for _ in {1..20}; do
    if curl -sf "${BRIDGE_URL}" >/dev/null 2>&1; then
      break
    fi
    sleep 0.25
  done
fi

# 2. Start Local Dashboard on port 3000 if not already listening
if ! curl -sf "http://127.0.0.1:${DASHBOARD_PORT}" >/dev/null 2>&1; then
  if command -v notify-send >/dev/null 2>&1; then
    notify-send -i "${ICON_PATH}" "PandaForge Dashboard" "Starting local Bridge (:${BRIDGE_PORT}) and Dashboard (:${DASHBOARD_PORT})..."
  fi
  if [[ -f "${INSTALL_DIR}/dashboard/server.js" ]]; then
    setsid nohup env NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT="${DASHBOARD_PORT}" HOSTNAME=0.0.0.0 PANDAFORGE_DASHBOARD_PUBLIC=1 \
      /usr/bin/env node "${INSTALL_DIR}/dashboard/server.js" \
      >"${LOG_DIR}/dashboard.log" 2>&1 </dev/null &
    echo $! > "${DASHBOARD_PID_FILE}"
  elif [[ -f "${INSTALL_DIR}/dashboard/.next/standalone/dashboard/server.js" ]]; then
    setsid nohup env NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT="${DASHBOARD_PORT}" HOSTNAME=0.0.0.0 PANDAFORGE_DASHBOARD_PUBLIC=1 \
      /usr/bin/env node "${INSTALL_DIR}/dashboard/.next/standalone/dashboard/server.js" \
      >"${LOG_DIR}/dashboard.log" 2>&1 </dev/null &
    echo $! > "${DASHBOARD_PID_FILE}"
  else
    setsid nohup env PANDAFORGE_DASHBOARD_PUBLIC=1 /usr/bin/env npm --prefix "${INSTALL_DIR}" run dev:dashboard \
      >"${LOG_DIR}/dashboard.log" 2>&1 </dev/null &
    echo $! > "${DASHBOARD_PID_FILE}"
  fi

  for _ in {1..40}; do
    if curl -sf "http://127.0.0.1:${DASHBOARD_PORT}" >/dev/null 2>&1; then
      break
    fi
    sleep 0.25
  done
fi

# 3. Open the Dashboard in browser (unless --no-open is passed)
if [[ "${ACTION}" != "--no-open" && "${2:-}" != "--no-open" ]]; then
  if command -v xdg-open >/dev/null 2>&1; then
    xdg-open "${DASHBOARD_URL}" >/dev/null 2>&1 &
  elif [[ -x /usr/bin/chromium ]]; then
    /usr/bin/chromium "${DASHBOARD_URL}" >/dev/null 2>&1 &
  fi
fi
