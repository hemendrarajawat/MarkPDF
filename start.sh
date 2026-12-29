#!/usr/bin/env bash
# MarkPDF launcher — installs Node.js if missing, builds once, then opens the app.
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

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

# Remove partial Puppeteer browser directories left by interrupted installs so npm ci does not abort.
cleanup_incomplete_puppeteer_cache() {
  local cache_dir
  cache_dir=$(puppeteer_cache_dir)
  for dir in "$cache_dir"/chrome-headless-shell/*/; do
    [ -d "$dir" ] || continue
    if [ -z "$(find "$dir" -maxdepth 2 \( -name 'chrome-headless-shell' -o -name 'chrome-headless-shell.exe' \) -type f 2>/dev/null)" ]; then
      echo "Removing incomplete Puppeteer cache: $dir"
      rm -rf "$dir"
    fi
  done
}

# Finish extracting any leftover Puppeteer zip archives (works around Node extract-zip exiting mid-stream).
finish_puppeteer_zips() {
  command -v unzip >/dev/null 2>&1 || return 0
  local cache_dir
  cache_dir=$(puppeteer_cache_dir)
  for browser_dir in "$cache_dir/chrome" "$cache_dir/chrome-headless-shell"; do
    [ -d "$browser_dir" ] || continue
    for zip_file in "$browser_dir"/*.zip; do
      [ -f "$zip_file" ] || continue
      local base build_id target_dir
      base=$(basename "$zip_file")
      build_id="${base%%-*}"
      for target_dir in "$browser_dir"/*-"$build_id"; do
        [ -d "$target_dir" ] || continue
        echo "Completing Puppeteer browser extraction for $build_id..."
        rm -rf "$target_dir"
        unzip -q "$zip_file" -d "$target_dir"
        rm -f "$zip_file"
      done
    done
  done
}

is_server_ready() {
  if command -v curl >/dev/null 2>&1; then
    curl -sf -o /dev/null http://localhost:3000
  else
    node -e "fetch('http://localhost:3000').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >/dev/null 2>&1
  fi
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
    echo "Please install Node.js 20+ from https://nodejs.org and re-run this script."
    exit 1
  fi
fi

NODE_VERSION=$(node -e "process.stdout.write(process.versions.node)")
echo "Node.js $NODE_VERSION ready."

# ── 2. Install dependencies (skipped if node_modules is current) ─────────────
LOCK_FILE="package-lock.json"
[ -f "$LOCK_FILE" ] || LOCK_FILE="package.json"
LOCK_HASH=$(file_hash "$LOCK_FILE")
INSTALL_MARKER="node_modules/.install-id"
STORED_INSTALL_HASH=$(cat "$INSTALL_MARKER" 2>/dev/null || true)

if [ ! -d "node_modules/next" ] || [ ! -d "node_modules/puppeteer" ] || [ "$LOCK_HASH" != "$STORED_INSTALL_HASH" ]; then
  echo "Installing dependencies..."
  cleanup_incomplete_puppeteer_cache
  npm ci --prefer-offline --no-audit --no-fund
  finish_puppeteer_zips
  echo "$LOCK_HASH" > "$INSTALL_MARKER"
else
  echo "Dependencies are up to date."
fi

# ── 3. Build (skipped if .next exists and package.json hasn't changed) ────────
BUILD_MARKER=".next/.build-id"
PKG_HASH=$(file_hash package.json)
STORED_HASH=$(cat "$BUILD_MARKER" 2>/dev/null || true)

if [ ! -d ".next" ] || [ ! -f ".next/BUILD_ID" ] || [ "$PKG_HASH" != "$STORED_HASH" ]; then
  echo "Building MarkPDF (first run takes ~2 minutes)..."
  npm run build
  echo "$PKG_HASH" > "$BUILD_MARKER"
else
  echo "Using existing build."
fi

# ── 4. Start server ───────────────────────────────────────────────────────────
echo "Starting MarkPDF at http://localhost:3000 ..."
npm start &
SERVER_PID=$!

cleanup() {
  if [ -n "${SERVER_PID:-}" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
    pkill -P "$SERVER_PID" 2>/dev/null || true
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
    echo ""
    echo "Error: MarkPDF server exited unexpectedly." >&2
    wait "$SERVER_PID" || true
    exit 1
  fi
  if is_server_ready; then
    SERVER_READY=true
    if command -v open >/dev/null 2>&1; then
      open http://localhost:3000       # macOS
    elif command -v xdg-open >/dev/null 2>&1; then
      xdg-open http://localhost:3000   # Linux
    fi
    break
  fi
done

if [ "$SERVER_READY" != "true" ]; then
  echo "Warning: Server did not respond within 30s, check output above." >&2
fi

echo ""
echo "MarkPDF is running at http://localhost:3000"
echo "Press Ctrl+C to stop."
wait "$SERVER_PID"
