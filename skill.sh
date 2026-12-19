#!/usr/bin/env bash
set -euo pipefail

# CamPaste Lightweight Agent Skill + Headless Background Daemon Installer
# Zero .dmg download, zero Gatekeeper quarantine! Installs:
#   1. ~/.campaste/campaste-cli.mjs (20 KB zero-dep background auto-paste daemon)
#   2. ~/.campaste/mcp-server.mjs (Local MCP server for Cursor / Claude Code / Codex)
#   3. ~/.agents/skills/campaste/SKILL.md & ~/.claude/skills/campaste/SKILL.md

BASE_URL="https://campaste.app"
CAM_DIR="$HOME/.campaste"
mkdir -p "$CAM_DIR/inbox" \
         "$HOME/.agents/skills/campaste" \
         "$HOME/.claude/skills/campaste"

echo "⬇️  Installing CamPaste lightweight daemon, MCP server & Agent Skill..."
curl -fsSL "$BASE_URL/campaste-cli.mjs" -o "$CAM_DIR/campaste-cli.mjs"
curl -fsSL "$BASE_URL/mcp-server.mjs" -o "$CAM_DIR/mcp-server.mjs"
curl -fsSL "$BASE_URL/SKILL.md" -o "$HOME/.agents/skills/campaste/SKILL.md"
cp "$HOME/.agents/skills/campaste/SKILL.md" "$HOME/.claude/skills/campaste/SKILL.md"
chmod +x "$CAM_DIR/campaste-cli.mjs" "$CAM_DIR/mcp-server.mjs"

NODE_BIN="$(command -v node || true)"
if [ -z "$NODE_BIN" ]; then
  echo "❌ Node.js (>= 18) is required. Install Node.js first (e.g. brew install node)."
  exit 1
fi

# Register MCP into Cursor & Codex automatically if present
node -e '
const fs = require("fs"), path = require("path"), os = require("os");
const home = os.homedir();
const mcpPath = path.join(home, ".campaste", "mcp-server.mjs");

const curDir = path.join(home, ".cursor");
if (fs.existsSync(curDir)) {
  const f = path.join(curDir, "mcp.json");
  let j = {};
  try { j = JSON.parse(fs.readFileSync(f, "utf8")); } catch {}
  j.mcpServers = j.mcpServers || {};
  j.mcpServers.campaste = { command: process.execPath, args: [mcpPath] };
  fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n");
}

const cdxDir = path.join(home, ".codex");
if (fs.existsSync(cdxDir)) {
  const f = path.join(cdxDir, "config.toml");
  const s = fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "";
  if (!s.includes("[mcp_servers.campaste]")) {
    fs.writeFileSync(f, s + `\n[mcp_servers.campaste]\ncommand = "${process.execPath}"\nargs = ["${mcpPath}"]\n`);
  }
}
'

# If full CamPaste.app GUI is NOT already running, register lightweight launchd background daemon on macOS
if [ "$(uname -s)" = "Darwin" ] && ! pgrep -f "/Applications/CamPaste.app/Contents/MacOS/CamPaste" >/dev/null 2>&1; then
  PLIST="$HOME/Library/LaunchAgents/app.campaste.daemon.plist"
  mkdir -p "$HOME/Library/LaunchAgents"
  cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>app.campaste.daemon</string>
  <key>ProgramArguments</key>
  <array>
    <string>$NODE_BIN</string>
    <string>$CAM_DIR/campaste-cli.mjs</string>
    <string>daemon</string>
  </array>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>StandardOutPath</key>
  <string>$CAM_DIR/daemon.log</string>
  <key>StandardErrorPath</key>
  <string>$CAM_DIR/daemon.log</string>
</dict>
</plist>
EOF
  launchctl unload "$PLIST" 2>/dev/null || true
  launchctl load "$PLIST"
fi

echo "✅ CamPaste Skill & Background Daemon installed!"
"$NODE_BIN" "$CAM_DIR/campaste-cli.mjs" qr
