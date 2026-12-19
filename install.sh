#!/usr/bin/env bash
set -euo pipefail

# CamPaste Unified 1-Line macOS Installer
# Zero Gatekeeper quarantine prompts, zero manual xattr:
#   1. Installs /Applications/CamPaste.app (Menu Bar app + Auto-Start on Login)
#   2. Auto-installs AI Agent Skill (Claude Code / Codex / Cursor / Antigravity) & Local MCP

BASE_URL="https://campaste.app"
CN_BASE_URL="https://cn.campaste.app:9443"
DMG_NAME="CamPaste-0.1.0-macOS.dmg"
DMG_URL="$BASE_URL/downloads/$DMG_NAME"
TMP_DMG="$(mktemp -t campaste.XXXXXX).dmg"
MNT_DIR="$(mktemp -d -t campaste_mnt.XXXXXX)"

# Automatically use Mainland China Huawei Cloud high-speed mirror when faster/reachable
if curl -fsSL --connect-timeout 1 --max-time 2 "$CN_BASE_URL/api/info" >/dev/null 2>&1; then
  DMG_URL="$CN_BASE_URL/downloads/$DMG_NAME"
fi

cleanup() {
  hdiutil detach "$MNT_DIR" -quiet 2>/dev/null || true
  rm -f "$TMP_DMG"
  rmdir "$MNT_DIR" 2>/dev/null || true
}
trap cleanup EXIT

echo "⬇️  Downloading CamPaste for macOS..."
if ! curl -fL --progress-bar "$DMG_URL" -o "$TMP_DMG"; then
  DMG_URL="$BASE_URL/downloads/$DMG_NAME"
  curl -fL --progress-bar "$DMG_URL" -o "$TMP_DMG"
fi

echo "📦 Installing CamPaste.app to /Applications..."
hdiutil attach "$TMP_DMG" -mountpoint "$MNT_DIR" -nobrowse -quiet
pkill -f "/Applications/CamPaste.app/Contents/MacOS/CamPaste" 2>/dev/null || true
rm -rf /Applications/CamPaste.app
cp -R "$MNT_DIR/CamPaste.app" /Applications/CamPaste.app
xattr -cr /Applications/CamPaste.app 2>/dev/null || true

# Auto-start CamPaste quietly in menu bar on login (zero TCC popups)
mkdir -p "$HOME/Library/LaunchAgents"
cat > "$HOME/Library/LaunchAgents/app.campaste.app.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>app.campaste.app</string>
  <key>ProgramArguments</key>
  <array>
    <string>/usr/bin/open</string>
    <string>-gj</string>
    <string>/Applications/CamPaste.app</string>
  </array>
  <key>RunAtLoad</key>
  <true/>
</dict>
</plist>
EOF

# Install Agent Skill + CLI + MCP integrations automatically
mkdir -p "$HOME/.campaste/inbox" "$HOME/.agents/skills/campaste" "$HOME/.claude/skills/campaste"
curl -fsSL "$BASE_URL/SKILL.md" -o "$HOME/.agents/skills/campaste/SKILL.md" 2>/dev/null || true
cp "$HOME/.agents/skills/campaste/SKILL.md" "$HOME/.claude/skills/campaste/SKILL.md" 2>/dev/null || true
curl -fsSL "$BASE_URL/campaste-cli.mjs" -o "$HOME/.campaste/campaste-cli.mjs" 2>/dev/null || true
curl -fsSL "$BASE_URL/mcp-server.mjs" -o "$HOME/.campaste/mcp-server.mjs" 2>/dev/null || true
chmod +x "$HOME/.campaste/campaste-cli.mjs" "$HOME/.campaste/mcp-server.mjs" 2>/dev/null || true

if command -v node >/dev/null 2>&1; then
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
    j.mcpServers.campaste = { command: "node", args: [mcpPath] };
    fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n");
  }
  const cdxDir = path.join(home, ".codex");
  if (fs.existsSync(cdxDir)) {
    const f = path.join(cdxDir, "config.toml");
    const s = fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "";
    if (!s.includes("[mcp_servers.campaste]")) {
      fs.writeFileSync(f, s + `\n[mcp_servers.campaste]\ncommand = "node"\nargs = ["${mcpPath}"]\n`);
    }
  }
  ' 2>/dev/null || true
fi

echo "🚀 Launching CamPaste..."
open /Applications/CamPaste.app

echo ""
echo "✅ CamPaste installed (Menu Bar App + AI Agent Skill + MCP)!"
echo "   Look for the [◉] viewfinder icon in your top menu bar (scan the QR code once with your phone)."
