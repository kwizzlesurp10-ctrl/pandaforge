#!/usr/bin/env node
/**
 * Builds a self-extracting executable Linux installer for PandaForge:
 *   dist/pandaforge-installer.run
 *
 * The installer bundles:
 *  - Standalone Bridge & MCP Server (esbuild-bundled with ws, zod, MCP SDK, Supabase)
 *  - Unpacked MV3 Chrome/Chromium Extension (extension/dist)
 *  - Standalone Production Next.js Dashboard (dashboard/.next/standalone + static + public)
 *  - Launcher script + Desktop Shortcut generator (Desktop + ~/.local/share/applications)
 */

import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const DIST_DIR = join(ROOT, "dist");
const STAGE_DIR = join(DIST_DIR, ".staging-installer");
const PAYLOAD_DIR = join(STAGE_DIR, "payload");
const PAYLOAD_TAR = join(STAGE_DIR, "payload.tar.gz");
const INSTALLER_OUT = join(DIST_DIR, "pandaforge-installer.run");

const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const VERSION = pkg.version || "0.1.0";

console.log(`🐼 Forging PandaForge v${VERSION} executable installer...`);

// 1. Clean & prepare staging directories
rmSync(STAGE_DIR, { recursive: true, force: true });
mkdirSync(PAYLOAD_DIR, { recursive: true });
mkdirSync(DIST_DIR, { recursive: true });

// 2. Build @pandaforge/core, extension, and bridge
console.log("📦 Building @pandaforge/core, extension, and bridge...");
execSync("npm run build", { cwd: ROOT, stdio: "inherit" });

// 3. Build standalone Next.js dashboard if not already built (or if --rebuild is passed)
const standaloneServer = join(ROOT, "dashboard", ".next", "standalone", "dashboard", "server.js");
if (!existsSync(standaloneServer) || process.argv.includes("--rebuild")) {
  console.log("📦 Building standalone Next.js dashboard...");
  execSync("npm run build -w dashboard", {
    cwd: ROOT,
    stdio: "inherit",
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", NEXT_OUTPUT: "standalone" },
  });
} else {
  console.log("📦 Using existing standalone Next.js dashboard build (pass --rebuild to force)...");
}

// 4. Bundle standalone Bridge + MCP server (inlining ws, zod, @modelcontextprotocol/sdk, @supabase/supabase-js)
console.log("🩸 Bundling standalone bridge & MCP executables...");
const bridgeOutDir = join(PAYLOAD_DIR, "bridge", "dist");
mkdirSync(bridgeOutDir, { recursive: true });
cpSync(
  join(ROOT, "packages", "core", "dist", "inject.global.js"),
  join(bridgeOutDir, "inject.global.js")
);

await build({
  absWorkingDir: join(ROOT, "bridge"),
  entryPoints: ["src/server.ts", "src/mcp-stdio.ts", "src/smoke.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  outdir: bridgeOutDir,
  external: ["playwright", "bufferutil", "utf-8-validate"],
  plugins: [
    {
      name: "inline-core",
      setup(b) {
        b.onResolve({ filter: /^@pandaforge\/core/ }, (a) => ({
          path: join(
            ROOT,
            "packages",
            "core",
            "src",
            `${a.path.split("/")[2] ?? "index"}.ts`
          ),
        }));
      },
    },
  ],
  banner: {
    js: "#!/usr/bin/env node\nimport { createRequire as __cr } from 'module'; const require = __cr(import.meta.url);",
  },
  logLevel: "info",
});

chmodSync(join(bridgeOutDir, "server.js"), 0o755);
chmodSync(join(bridgeOutDir, "mcp-stdio.js"), 0o755);

// 5. Copy unpacked MV3 extension
console.log("🧩 Packaging unpacked MV3 extension...");
cpSync(
  join(ROOT, "extension", "dist"),
  join(PAYLOAD_DIR, "extension", "dist"),
  { recursive: true }
);

// 6. Copy standalone Next.js dashboard (standalone + static + public) + playwright runtime for bridge
console.log("🖥️  Packaging standalone Dashboard & Bridge runtime...");
cpSync(
  join(ROOT, "dashboard", ".next", "standalone"),
  PAYLOAD_DIR,
  { recursive: true, dereference: true }
);
for (const pkgName of ["playwright", "playwright-core"]) {
  const srcPkg = join(ROOT, "node_modules", pkgName);
  if (existsSync(srcPkg)) {
    cpSync(srcPkg, join(PAYLOAD_DIR, "node_modules", pkgName), {
      recursive: true,
      dereference: true,
    });
  }
}
cpSync(
  join(ROOT, "dashboard", ".next", "static"),
  join(PAYLOAD_DIR, "dashboard", ".next", "static"),
  { recursive: true }
);
if (existsSync(join(ROOT, "dashboard", "public"))) {
  cpSync(
    join(ROOT, "dashboard", "public"),
    join(PAYLOAD_DIR, "dashboard", "public"),
    { recursive: true }
  );
}

// 7. Create launcher script inside payload/bin/pandaforge-dashboard
const binDir = join(PAYLOAD_DIR, "bin");
mkdirSync(binDir, { recursive: true });

const launcherScript = `#!/usr/bin/env bash
set -euo pipefail

SOURCE_PATH="\${BASH_SOURCE[0]}"
while [ -h "\${SOURCE_PATH}" ]; do
  DIR="$(cd -P "$(dirname "\${SOURCE_PATH}")" >/dev/null 2>&1 && pwd)"
  SOURCE_PATH="$(readlink "\${SOURCE_PATH}")"
  [[ "\${SOURCE_PATH}" != /* ]] && SOURCE_PATH="\${DIR}/\${SOURCE_PATH}"
done
SCRIPT_DIR="$(cd -P "$(dirname "\${SOURCE_PATH}")" >/dev/null 2>&1 && pwd)"
INSTALL_DIR="$(cd "\${SCRIPT_DIR}/.." && pwd)"

LOG_DIR="\${HOME}/.cache/pandaforge"
BRIDGE_PORT="\${PANDAFORGE_PORT:-8787}"
DASHBOARD_PORT="\${PORT:-3000}"
BRIDGE_URL="http://127.0.0.1:\${BRIDGE_PORT}/health"
DASHBOARD_URL="http://localhost:\${DASHBOARD_PORT}"
ICON_PATH="\${INSTALL_DIR}/extension/dist/icons/icon128.png"

mkdir -p "\${LOG_DIR}"

ACTION="\${1:-start}"

stop_services() {
  pkill -f "bridge/dist/server.js" 2>/dev/null || true
  pkill -f "dashboard/server.js" 2>/dev/null || true
  fuser -k "\${BRIDGE_PORT}/tcp" >/dev/null 2>&1 || true
  fuser -k "\${DASHBOARD_PORT}/tcp" >/dev/null 2>&1 || true
}

case "\${ACTION}" in
  stop)
    stop_services
    if command -v notify-send >/dev/null 2>&1; then
      notify-send -i "\${ICON_PATH}" "PandaForge" "Stopped local Bridge & Dashboard."
    fi
    echo "PandaForge Bridge and Dashboard stopped."
    exit 0
    ;;
  status)
    echo -n "Bridge (:\${BRIDGE_PORT}): "
    if curl -sf "\${BRIDGE_URL}" >/dev/null 2>&1; then
      echo "ONLINE"
    else
      echo "OFFLINE"
    fi
    echo -n "Dashboard (:\${DASHBOARD_PORT}): "
    if curl -sf "http://127.0.0.1:\${DASHBOARD_PORT}" >/dev/null 2>&1; then
      echo "ONLINE (\${DASHBOARD_URL})"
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
if ! curl -sf "\${BRIDGE_URL}" >/dev/null 2>&1; then
  setsid nohup env PANDAFORGE_MODE=extension PANDAFORGE_PORT="\${BRIDGE_PORT}" \\
    /usr/bin/env node "\${INSTALL_DIR}/bridge/dist/server.js" \\
    >"\${LOG_DIR}/bridge.log" 2>&1 </dev/null &

  for _ in {1..20}; do
    if curl -sf "\${BRIDGE_URL}" >/dev/null 2>&1; then
      break
    fi
    sleep 0.25
  done
fi

# 2. Start Local Dashboard on port 3000 if not already listening
if ! curl -sf "http://127.0.0.1:\${DASHBOARD_PORT}" >/dev/null 2>&1; then
  if command -v notify-send >/dev/null 2>&1; then
    notify-send -i "\${ICON_PATH}" "PandaForge Dashboard" "Starting local Bridge (:\${BRIDGE_PORT}) and Dashboard (:\${DASHBOARD_PORT})..."
  fi
  if [[ -f "\${INSTALL_DIR}/dashboard/server.js" ]]; then
    setsid nohup env NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT="\${DASHBOARD_PORT}" HOSTNAME=0.0.0.0 \\
      /usr/bin/env node "\${INSTALL_DIR}/dashboard/server.js" \\
      >"\${LOG_DIR}/dashboard.log" 2>&1 </dev/null &
  elif [[ -f "\${INSTALL_DIR}/dashboard/.next/standalone/dashboard/server.js" ]]; then
    setsid nohup env NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT="\${DASHBOARD_PORT}" HOSTNAME=0.0.0.0 \\
      /usr/bin/env node "\${INSTALL_DIR}/dashboard/.next/standalone/dashboard/server.js" \\
      >"\${LOG_DIR}/dashboard.log" 2>&1 </dev/null &
  else
    setsid nohup /usr/bin/env npm --prefix "\${INSTALL_DIR}" run dev:dashboard \\
      >"\${LOG_DIR}/dashboard.log" 2>&1 </dev/null &
  fi

  for _ in {1..40}; do
    if curl -sf "http://127.0.0.1:\${DASHBOARD_PORT}" >/dev/null 2>&1; then
      break
    fi
    sleep 0.25
  done
fi

# 3. Open the Dashboard in browser (unless --no-open is passed)
if [[ "\${ACTION}" != "--no-open" && "\${2:-}" != "--no-open" ]]; then
  if command -v xdg-open >/dev/null 2>&1; then
    xdg-open "\${DASHBOARD_URL}" >/dev/null 2>&1 &
  elif [[ -x /usr/bin/chromium ]]; then
    /usr/bin/chromium "\${DASHBOARD_URL}" >/dev/null 2>&1 &
  fi
fi
`;

writeFileSync(join(binDir, "pandaforge-dashboard"), launcherScript, {
  mode: 0o755,
});

// 8. Create compressed payload tarball
console.log("🗜️  Compressing payload archive...");
execSync(`tar -czf "${PAYLOAD_TAR}" -C "${PAYLOAD_DIR}" .`, {
  stdio: "inherit",
});

const payloadBuffer = readFileSync(PAYLOAD_TAR);
const payloadSha256 = createHash("sha256").update(payloadBuffer).digest("hex");

// 9. Build self-extracting shell header + binary payload
const installerHeader = `#!/usr/bin/env bash
# ==============================================================================
#  🐼 PandaForge v${VERSION} — Self-Extracting Executable Installer
#  Installs PandaForge Bridge (:8787), Standalone Dashboard (:3000),
#  Unpacked MV3 Extension, CLI links, and Desktop Shortcut.
# ==============================================================================
set -euo pipefail

VERSION="${VERSION}"
EXPECTED_SHA256="${payloadSha256}"
INSTALL_DIR="\${PANDAFORGE_INSTALL_DIR:-\${HOME}/.local/opt/PandaForge}"
BIN_DIR="\${PANDAFORGE_BIN_DIR:-\${HOME}/.local/bin}"
DESKTOP_DIR="\${HOME}/Desktop"
APPS_DIR="\${HOME}/.local/share/applications"
CREATE_DESKTOP=1
AUTO_START=0
UNINSTALL=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --prefix)
      INSTALL_DIR="$2"
      shift 2
      ;;
    --bin-dir)
      BIN_DIR="$2"
      shift 2
      ;;
    --no-desktop)
      CREATE_DESKTOP=0
      shift
      ;;
    --start)
      AUTO_START=1
      shift
      ;;
    --uninstall)
      UNINSTALL=1
      shift
      ;;
    -h|--help)
      cat <<EOF
PandaForge v\${VERSION} Self-Extracting Installer

Usage:
  ./pandaforge-installer.run [options]

Options:
  --prefix <dir>    Installation directory (default: ~/.local/opt/PandaForge)
  --bin-dir <dir>   CLI symlink directory (default: ~/.local/bin)
  --no-desktop      Skip creating the Desktop shortcut
  --start           Start PandaForge Bridge & Dashboard immediately after install
  --uninstall       Stop services and remove PandaForge installation & shortcuts
  -h, --help        Show this help message
EOF
      exit 0
      ;;
    *)
      echo "Unknown option: $1 (use --help for usage)" >&2
      exit 1
      ;;
  esac
done

if [[ "\${UNINSTALL}" -eq 1 ]]; then
  echo "🐼 Uninstalling PandaForge from \${INSTALL_DIR}..."
  if [[ -x "\${INSTALL_DIR}/bin/pandaforge-dashboard" ]]; then
    "\${INSTALL_DIR}/bin/pandaforge-dashboard" stop >/dev/null 2>&1 || true
  fi
  rm -rf "\${INSTALL_DIR}"
  rm -f "\${BIN_DIR}/pandaforge-dashboard" "\${BIN_DIR}/pandaforge-bridge" "\${BIN_DIR}/pandaforge-mcp"
  rm -f "\${DESKTOP_DIR}/pandaforge-dashboard.desktop" "\${APPS_DIR}/pandaforge-dashboard.desktop"
  echo "✓ PandaForge uninstalled."
  exit 0
fi

if ! command -v node >/dev/null 2>&1; then
  echo "❌ Error: Node.js (>=20) is required but was not found in PATH." >&2
  exit 1
fi

echo "🐼 Installing PandaForge v\${VERSION}..."
echo "   Target directory : \${INSTALL_DIR}"
echo "   CLI bin directory: \${BIN_DIR}"

ARCHIVE_LINE="$(awk '/^__PANDAFORGE_PAYLOAD_BELOW__$/ {print NR + 1; exit 0; }' "$0")"
TMP_TAR="$(mktemp "\${TMPDIR:-/tmp}/pandaforge-payload.XXXXXX.tar.gz")"
trap 'rm -f "\${TMP_TAR}"' EXIT

tail -n +"\${ARCHIVE_LINE}" "$0" > "\${TMP_TAR}"

ACTUAL_SHA256="$(sha256sum "\${TMP_TAR}" | awk '{print $1}')"
if [[ "\${ACTUAL_SHA256}" != "\${EXPECTED_SHA256}" ]]; then
  echo "❌ Checksum verification failed! Expected \${EXPECTED_SHA256}, got \${ACTUAL_SHA256}" >&2
  exit 1
fi
echo "✓ Payload SHA-256 verified (\${ACTUAL_SHA256:0:16}...)"

rm -rf "\${INSTALL_DIR}"
mkdir -p "\${INSTALL_DIR}" "\${BIN_DIR}" "\${APPS_DIR}"
tar -xzf "\${TMP_TAR}" -C "\${INSTALL_DIR}"

chmod +x "\${INSTALL_DIR}/bin/pandaforge-dashboard" \\
         "\${INSTALL_DIR}/bridge/dist/server.js" \\
         "\${INSTALL_DIR}/bridge/dist/mcp-stdio.js"

# Also sync repo scripts/start-dashboard.sh if /home/keef/pandaforge exists so both paths stay identical
if [[ -d "/home/keef/pandaforge/scripts" ]]; then
  cp "\${INSTALL_DIR}/bin/pandaforge-dashboard" "/home/keef/pandaforge/scripts/start-dashboard.sh" 2>/dev/null || true
  chmod +x "/home/keef/pandaforge/scripts/start-dashboard.sh" 2>/dev/null || true
fi

ln -sf "\${INSTALL_DIR}/bin/pandaforge-dashboard" "\${BIN_DIR}/pandaforge-dashboard"
ln -sf "\${INSTALL_DIR}/bridge/dist/server.js" "\${BIN_DIR}/pandaforge-bridge"
ln -sf "\${INSTALL_DIR}/bridge/dist/mcp-stdio.js" "\${BIN_DIR}/pandaforge-mcp"

DESKTOP_CONTENT="[Desktop Entry]
Version=1.0
Type=Application
Name=PandaForge Dashboard
Comment=Start PandaForge local Bridge (:8787) and Dashboard (:3000)
Exec=\${INSTALL_DIR}/bin/pandaforge-dashboard
Path=\${INSTALL_DIR}
Icon=\${INSTALL_DIR}/extension/dist/icons/icon128.png
Terminal=false
Categories=Development;WebDevelopment;
Actions=Restart;Stop;

[Desktop Action Restart]
Name=Restart Bridge & Dashboard
Exec=\${INSTALL_DIR}/bin/pandaforge-dashboard restart

[Desktop Action Stop]
Name=Stop Bridge & Dashboard
Exec=\${INSTALL_DIR}/bin/pandaforge-dashboard stop
"

printf "%s" "\${DESKTOP_CONTENT}" > "\${APPS_DIR}/pandaforge-dashboard.desktop"
chmod +x "\${APPS_DIR}/pandaforge-dashboard.desktop"

if [[ "\${CREATE_DESKTOP}" -eq 1 ]]; then
  mkdir -p "\${DESKTOP_DIR}"
  printf "%s" "\${DESKTOP_CONTENT}" > "\${DESKTOP_DIR}/pandaforge-dashboard.desktop"
  chmod +x "\${DESKTOP_DIR}/pandaforge-dashboard.desktop"
  if command -v gio >/dev/null 2>&1; then
    gio set "\${DESKTOP_DIR}/pandaforge-dashboard.desktop" metadata::trusted true 2>/dev/null || true
  fi
  echo "✓ Created Desktop shortcut: \${DESKTOP_DIR}/pandaforge-dashboard.desktop"
fi

echo "✓ Created Application menu shortcut: \${APPS_DIR}/pandaforge-dashboard.desktop"
echo "✓ Installed CLI commands: pandaforge-dashboard, pandaforge-bridge, pandaforge-mcp"
echo "✓ Unpacked Chrome extension path: \${INSTALL_DIR}/extension/dist"

if [[ "\${AUTO_START}" -eq 1 ]]; then
  echo "🚀 Starting PandaForge Bridge & Dashboard..."
  "\${INSTALL_DIR}/bin/pandaforge-dashboard" --no-open
fi

echo "🎉 PandaForge v\${VERSION} installation complete!"
exit 0
__PANDAFORGE_PAYLOAD_BELOW__
`;

const headerBuffer = Buffer.from(installerHeader, "utf8");
writeFileSync(INSTALLER_OUT, Buffer.concat([headerBuffer, payloadBuffer]), {
  mode: 0o755,
});

// Clean up temporary staging dir
rmSync(STAGE_DIR, { recursive: true, force: true });

const sizeMb = (statSync(INSTALLER_OUT).size / (1024 * 1024)).toFixed(2);
console.log(
  `✅ Self-extracting installer created: ${INSTALLER_OUT} (${sizeMb} MB, SHA-256 payload: ${payloadSha256.slice(0, 16)}...)`
);
