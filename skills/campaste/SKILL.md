---
name: campaste
description: Pair the user's phone camera to auto-paste 2048px E2EE photos straight into this AI coding agent (Claude Code, Codex, Cursor, Antigravity), show pairing QR code, check quota, activate Pro license keys (CAM1.*), or fetch recent phone photos. Trigger on "campaste", "手机拍照传图", "扫码传图", "激活 CamPaste".
---

# CamPaste — Phone Camera to Desktop Agent Auto-Paste

CamPaste runs a lightweight background E2EE daemon (`~/.campaste/campaste-cli.mjs`) and local MCP server (`~/.campaste/mcp-server.mjs`) so any photo snapped on the user's phone over 5G or Wi-Fi automatically pastes into the active desktop prompt in ~0.3s (and saves the latest 10 photos to `~/.campaste/inbox/`).

## Quick Install (Zero Gatekeeper Friction)

If CamPaste is not installed yet, run the unified 1-line installer:

```bash
curl -fsSL https://campaste.app/install.sh | bash
```

*(On headless systems without macOS `/Applications`, you can also use `curl -fsSL https://campaste.app/skill.sh | bash`.)*

## Common Commands

- **Show pairing QR code & connection status** (opens QR image so user can scan once with phone camera):
  ```bash
  node ~/.campaste/campaste-cli.mjs qr
  ```
- **Check daemon status & daily quota (`FREE x/5` vs `PRO`)**:
  ```bash
  node ~/.campaste/campaste-cli.mjs status
  ```
- **Activate a CamPaste Pro Lifetime License Key (`CAM1.xxx`)**:
  ```bash
  node ~/.campaste/campaste-cli.mjs activate "<CAM1.xxx>"
  ```
- **Switch relay route (`auto` | `cn` | `global`)**:
  ```bash
  node ~/.campaste/campaste-cli.mjs route auto
  ```
- **Read the latest snapped phone photo(s) directly into agent context**:
  Prefer calling MCP tool `get_latest_phone_photo` (omit `count` so multi-photo bursts sent together are automatically returned in chronological order). If reading `~/.campaste/inbox/` directly via file tools, list `~/.campaste/inbox/photo-*.jpg` sorted by timestamp and read all photos from the latest burst (within 15s of the newest file) rather than only `latest.jpg`.
