# CamPaste

**Snap a photo on your phone. It auto-pastes straight into Claude Code, Codex, Cursor, or Antigravity in ~0.3s — encrypted end-to-end.**

[![Website](https://img.shields.io/badge/Website-campaste.app-16a34a?style=flat-square)](https://campaste.app/en/)
[![Release](https://img.shields.io/badge/Release-v0.1.0-111827?style=flat-square)](https://github.com/dll-create/campaste/releases/latest)
[![License: MIT](https://img.shields.io/badge/CLI%20%26%20MCP-MIT-blue?style=flat-square)](./LICENSE)
[![Platforms](https://img.shields.io/badge/Platform-macOS%20%7C%20Windows%20%7C%20iOS%20%7C%20Android-4b5563?style=flat-square)](https://campaste.app/en/)

[**English**](./README.md) · [**简体中文**](./README.zh-CN.md) · [**Official Website & Downloads →**](https://campaste.app/en/)

![CamPaste — Phone Camera to Desktop AI Coding Agent](./assets/preview.jpg)

---

## Why CamPaste?

Desktop AI coding agents (**Claude Code**, **Codex CLI**, **Cursor**, **Antigravity**) run on your computer — not on your phone.

Whenever you need to show your agent a **whiteboard architecture sketch**, a **UI bug on a real iOS/Android test device**, a **paper spec**, or an **error monitor on-site over cellular 5G**, getting that photo into your terminal or IDE prompt is pure friction:
- **AirDrop** fails across Corporate VPNs, cellular data, Android ↔ Mac, or iPhone ↔ Windows.
- **Slack / Telegram / Email** compresses fine text into blurry OCR artifacts, clutters your chat history, and stores your private workspace photos on third-party servers.

**CamPaste makes your phone camera feel wired directly to your desktop AI prompt — with zero mobile app install and zero-knowledge `AES-256-GCM` encryption.**

---

## Quick Install

### macOS (1-Line Install — Menu Bar App + Local MCP + Agent Skill)

Installs `CamPaste.app` into `/Applications` (zero Gatekeeper `xattr` friction) and wires up the local **AI Direct-Read** MCP & Agent Skill for Claude Code, Codex, Cursor, and Antigravity:

```bash
curl -fsSL https://campaste.app/install.sh | bash
```

*(Prefer GUI? Download [**CamPaste-0.1.0-macOS.dmg**](https://github.com/dll-create/campaste/releases/latest) directly from Releases or [**campaste.app/en/**](https://campaste.app/en/).)*

### Windows 10 / 11

- **System Tray App (`.exe`)**: Download [**CamPaste_0.1.0_x64-setup.exe**](https://github.com/dll-create/campaste/releases/latest) from Releases or [**campaste.app/en/**](https://campaste.app/en/).
- **Headless CLI + Agent Skill (PowerShell)**:
  ```powershell
  irm https://campaste.app/skill.ps1 | iex
  ```

### Agent Skill Only (`skills` CLI)

```bash
npx skills add dll-create/campaste
```

---

## Two Zero-Friction Workflows

### 1. Auto-Paste Mode (Default)
1. Click the **CamPaste** icon in your macOS menu bar or Windows system tray and **scan the QR code once** with your phone camera (no mobile app required — tap *"Add to Home Screen"* to save it as a 1-tap camera icon).
2. Keep your cursor inside **Claude Code**, **Codex**, **Cursor**, or **Antigravity**.
3. Snap a photo on your phone. Within **~0.3s**, a crisp **2048px** OCR-optimized image pastes directly into your prompt. You decide when to press Enter.

### 2. AI Direct-Read Mode (Local MCP + Skill — No Focus Required)
Forgot to click into your terminal input box before snapping? No problem.
CamPaste automatically keeps a rolling local ring buffer of your last **10** decrypted photos in `~/.campaste/inbox/` (auto-pruning older files so disk usage never grows) and exposes a zero-dependency local MCP tool (`get_latest_phone_photo`).

Just say to your agent:
> *"Look at the photo I just took on my phone and fix this layout bug."*

---

## Zero-Knowledge End-to-End Encryption (`AES-256-GCM`)

Your photos contain proprietary code, whiteboards, and client environments. **Our relay servers mathematically cannot decrypt them.**

```text
┌───────────────────────────┐          Blind RAM Relay          ┌───────────────────────────────┐
│  Phone Browser (iOS/Andr) │   Ciphertext + 12B IV + AuthTag   │  Desktop (macOS / Windows)    │
│                           │ ────────────────────────────────▶ │                               │
│ 1. Resize 2048px on-device│    • Zero plaintext               │ 1. Pull & immediately wipe    │
│ 2. WebCrypto AES-256-GCM  │    • Zero disk persistence        │ 2. Decrypt locally in RAM     │
│    using local room key   │    • Auto-wiped on pull / 60s TTL │ 3. Paste to prompt + MCP inbox│
└───────────────────────────┘                                   └───────────────────────────────┘
              ▲                                                                 ▲
              └────────── Key stays in QR URL #fragment / ECDH P-256 ───────────┘
                           (Never transmitted in HTTP requests)
```

See [`SECURITY.md`](./SECURITY.md) and the auditable open-source implementations in [`cli/campaste-cli.mjs`](./cli/campaste-cli.mjs) and [`mcp/mcp-server.mjs`](./mcp/mcp-server.mjs).

---

## How CamPaste Compares

| Feature | AirDrop / Phone Link | Slack / Telegram / WeChat | **CamPaste** |
| :--- | :---: | :---: | :---: |
| **iOS ↔ macOS** | Sometimes (breaks on VPN) | Manual copy-paste | **0.3s Auto-Paste** |
| **Android ↔ macOS / iOS ↔ Windows** | No | Manual copy-paste | **0.3s Auto-Paste** |
| **Works on Cellular 5G + Corporate VPN** | No | Yes | **Yes** |
| **Mobile App Install Required** | Built-in | Heavy App + Login | **Zero App (Browser WebApp)** |
| **Zero-Knowledge E2EE** | Local | Cloud-stored plaintext | **AES-256-GCM + RAM wipe** |
| **AI Direct-Read (MCP + Agent Skill)** | No | No | **Built-in** |

---

👉 **Not sure if you need LocalSend, KDE Connect, Blip, or CamPaste?** Use the **[Interactive Cross-Device Tool Finder](https://campaste.app/finder/)** or see the **[15-Tool Open-Source Benchmark](https://github.com/dll-create/awesome-cross-device-clipboard)**.

👉 **Looking for E-commerce Returns, Warehouse QC, Repair Tickets & Paper Receipts?** See the zero-jargon **[CamPaste Operations & Tickets Edition](https://campaste.app/tickets/)**.

---

## What's in This Repository?

To keep the client-side AI bridge 100% transparent and auditable, this repository open-sources all local CLI, MCP, and Skill components under MIT:

- [`skills/campaste/SKILL.md`](./skills/campaste/SKILL.md) — Official Agent Skill definition for Claude Code, Codex, Cursor & Antigravity.
- [`mcp/mcp-server.mjs`](./mcp/mcp-server.mjs) — Zero-dependency 99-line stdio MCP server exposing `get_latest_phone_photo` from `~/.campaste/inbox`.
- [`cli/campaste-cli.mjs`](./cli/campaste-cli.mjs) — Zero-dependency Node.js E2EE background daemon, terminal QR generator, and offline `Ed25519` license verifier.
- [`install.sh`](./install.sh) / [`skill.sh`](./skill.sh) / [`skill.ps1`](./skill.ps1) — Auditable 1-line setup scripts.
- [`SECURITY.md`](./SECURITY.md) — Cryptographic threat model & E2EE specification.

---

## Pricing (Free Forever Tier + One-Time Pro)

- **CamPaste Free ($0)**: **5 encrypted photos every day**, forever. Full 2048px clarity, Auto-Paste, and AI Direct-Read MCP included. No account required.
- **CamPaste Pro ($9.9 Early Bird one-time lifetime, 50% OFF regular $19.9)**: Unlimited daily photos across Wi-Fi & 5G, up to **3 computers (macOS + Windows)** per license key. Zero subscriptions.

👉 **Get CamPaste & Pro Lifetime at [https://campaste.app/](https://campaste.app/)**
