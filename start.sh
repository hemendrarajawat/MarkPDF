#!/usr/bin/env bash
# MarkPDF launcher — installs Node.js if missing, builds once, then opens the app.
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" && pwd)"
cd "$SCRIPT_DIR"

PORT="${PORT:-3000}"
export PORT

file_hash() {
  local target="$1"
  if command -v md5sum >/dev/null 2>&1; then
    md5sum "$target" | cut -d' ' -f1
  elif command -v md5 >/dev/null 2>&1; then
    md5 -q "$target"
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$target" | cut -d' ' -f1
  else
    cksum "$target" | cut -d' ' -f1
  fi
}

puppeteer_cache_dir() {
  echo "${PUPPETEER_CACHE_DIR:-$HOME/.cache/puppeteer}"
}

# Remove leftover staging folders and partial Puppeteer browser directories so installs do not abort.
cleanup_incomplete_puppeteer_cache() {
  local cache_dir
  cache_dir=$(puppeteer_cache_dir)

  for browser_dir in "$cache_dir/chrome" "$cache_dir/chrome-headless-shell"; do
    [ -d "$browser_dir" ] || continue
    for tmp_dir in "$browser_dir"/.install-tmp-*; do
      [ -d "$tmp_dir" ] || continue
      echo "Removing interrupted Puppeteer staging cache: $tmp_dir"
      rm -rf "$tmp_dir"
    done
  done

  for dir in "$cache_dir"/chrome/*/; do
    [ -d "$dir" ] || continue
    if [ -z "$(find "$dir" -maxdepth 5 \( -name 'chrome' -o -name 'chrome.exe' -o -name 'Google Chrome for Testing' \) -type f 2>/dev/null)" ]; then
      echo "Removing incomplete Puppeteer cache: $dir"
      rm -rf "$dir"
    fi
  done

  for dir in "$cache_dir"/chrome-headless-shell/*/; do
    [ -d "$dir" ] || continue
    if [ -z "$(find "$dir" -maxdepth 3 \( -name 'chrome-headless-shell' -o -name 'chrome-headless-shell.exe' \) -type f 2>/dev/null)" ]; then
      echo "Removing incomplete Puppeteer cache: $dir"
      rm -rf "$dir"
    fi
  done
}

is_port_in_use() {
  node -e "
    const net = require('net');
    const port = Number(process.argv[1]);
    const check = (host) => new Promise((resolve) => {
      const s = net.connect({ port, host });
      s.once('connect', () => { s.destroy(); resolve(true); });
      s.once('error', () => resolve(false));
    });
    Promise.all([check('127.0.0.1'), check('::1')]).then((r) => process.exit(r.some(Boolean) ? 0 : 1));
  " "$PORT" >/dev/null 2>&1
}

is_server_ready() {
  local url="http://127.0.0.1:$PORT/api/health"
  if command -v curl >/dev/null 2>&1; then
    curl -sf --max-time 2 -o /dev/null "$url"
  else
    node -e "fetch(process.argv[1]).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" "$url" >/dev/null 2>&1
  fi
}

is_puppeteer_browser_ready() {
  if [ -n "${PUPPETEER_EXECUTABLE_PATH:-}" ] || [ "${PUPPETEER_SKIP_DOWNLOAD:-}" = "true" ] || [ "${PUPPETEER_SKIP_DOWNLOAD:-}" = "1" ]; then
    return 0
  fi
  node -e "
    (async () => {
      const fs = require('fs');
      const puppeteer = require('puppeteer');
      const ep = await puppeteer.executablePath();
      process.exit(ep && fs.existsSync(ep) ? 0 : 1);
    })().catch(() => process.exit(1));
  " >/dev/null 2>&1
}

# ── 1. Ensure Node.js is available ───────────────────────────────────────────
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js not found — installing..."
  if command -v brew >/dev/null 2>&1; then
    brew install node
  elif command -v apt-get >/dev/null 2>&1; then
    curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
    sudo apt-get install -y nodejs
  elif command -v dnf >/dev/null 2>&1; then
    sudo dnf install -y nodejs
  else
    echo ""
    echo "Could not auto-install Node.js on this system."
    echo "Please install Node.js 22+ from https://nodejs.org and re-run this script."
    exit 1
  fi
fi

NODE_VERSION=$(node -e "process.stdout.write(process.versions.node)")
if ! node -e "const [M,m]=process.versions.node.split('.').map(Number);process.exit(M>20||(M===20&&m>=9)?0:1)"; then
  echo "Error: Node.js $NODE_VERSION is too old. MarkPDF requires Node.js 20.9+ (22+ recommended)." >&2
  echo "Please upgrade Node.js from https://nodejs.org and re-run this script." >&2
  exit 1
fi
echo "Node.js $NODE_VERSION ready."

# ── 2. Install dependencies (skipped if node_modules is current) ─────────────
LOCK_FILE="package-lock.json"
[ -f "$LOCK_FILE" ] || LOCK_FILE="package.json"
LOCK_HASH=$(file_hash "$LOCK_FILE")
INSTALL_MARKER="node_modules/.install-id"
STORED_INSTALL_HASH=$(cat "$INSTALL_MARKER" 2>/dev/null || true)

if [ ! -f "node_modules/next/package.json" ] || [ ! -f "node_modules/puppeteer/package.json" ] || [ ! -f "node_modules/next/dist/bin/next" ] || [ "$LOCK_HASH" != "$STORED_INSTALL_HASH" ]; then
  echo "Installing dependencies..."
  cleanup_incomplete_puppeteer_cache
  if [ "$(uname -s)" = "Linux" ] && ! command -v unzip >/dev/null 2>&1; then
    echo "Warning: 'unzip' is not installed; Puppeteer browser extraction may fail without it." >&2
  fi
  export PUPPETEER_CHROME_HEADLESS_SHELL_SKIP_DOWNLOAD="${PUPPETEER_CHROME_HEADLESS_SHELL_SKIP_DOWNLOAD:-true}"
  if [ -f "package-lock.json" ]; then
    npm ci --foreground-scripts --prefer-offline --no-audit --no-fund
  else
    npm install --foreground-scripts --prefer-offline --no-audit --no-fund
  fi
  echo "$LOCK_HASH" > "$INSTALL_MARKER"
else
  echo "Dependencies are up to date."
fi

if ! is_puppeteer_browser_ready; then
  echo "Installing Chromium for PDF export..."
  cleanup_incomplete_puppeteer_cache
  node node_modules/puppeteer/lib/puppeteer/node/cli.js browsers install chrome
fi

# ── 3. Build (skipped if .next exists and source/package hasn't changed) ─────
BUILD_MARKER=".next/.build-id"
PKG_HASH=$(file_hash package.json)
GIT_HEAD=$(git rev-parse HEAD 2>/dev/null || true)
BUILD_ID_INPUT="${PKG_HASH}:${GIT_HEAD}"
STORED_HASH=$(cat "$BUILD_MARKER" 2>/dev/null || true)

if [ ! -d ".next" ] || [ ! -f ".next/BUILD_ID" ] || [ "$BUILD_ID_INPUT" != "$STORED_HASH" ]; then
  echo "Building MarkPDF (first run takes ~2 minutes)..."
  rm -rf .next
  npm run build
  echo "$BUILD_ID_INPUT" > "$BUILD_MARKER"
else
  echo "Using existing build."
fi

# ── 4. Start server ───────────────────────────────────────────────────────────
if is_port_in_use; then
  echo "" >&2
  echo "Error: Port $PORT is already in use. Stop the existing server or set PORT=<port> and try again." >&2
  exit 1
fi

echo "Starting MarkPDF at http://localhost:$PORT ..."
NODE_ENV=production node node_modules/next/dist/bin/next start -p "$PORT" &
SERVER_PID=$!

cleanup() {
  if [ -n "${SERVER_PID:-}" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
    kill "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
  fi
}
trap cleanup INT TERM

# ── 5. Open browser once the server is up ────────────────────────────────────
SERVER_READY=false
for i in $(seq 1 30); do
  sleep 1
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    echo "" >&2
    echo "Error: MarkPDF server exited unexpectedly." >&2
    wait "$SERVER_PID" || true
    exit 1
  fi
  if is_server_ready; then
    SERVER_READY=true
    if command -v open >/dev/null 2>&1; then
      open "http://localhost:$PORT"       # macOS
    elif command -v xdg-open >/dev/null 2>&1; then
      xdg-open "http://localhost:$PORT"   # Linux
    fi
    break
  fi
done

if [ "$SERVER_READY" != "true" ]; then
  echo "Warning: Server did not respond within 30s, check output above." >&2
fi

echo ""
echo "MarkPDF is running at http://localhost:$PORT"
echo "Press Ctrl+C to stop."
wait "$SERVER_PID"
