# CamPaste（中文说明）
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-dll-create-campaste-8372fd03/badge.svg)](https://www.tensorblock.co/mcp/servers/github-dll-create-campaste-8372fd03)


**手机拍一张照，约 0.3 秒端到端加密自动贴进电脑上的 Claude Code、Codex、Cursor 或 Antigravity 对话框。**

[**English**](./README.md) · [**简体中文**](./README.zh-CN.md) · [**访问官网下载 →**](https://campaste.app/)

![CamPaste — 手机拍照直贴电脑 AI 编程助手](./assets/preview.jpg)

---

## 解决什么痛点？

桌面端的 **Claude Code**、**Codex CLI**、**Cursor**、**Antigravity** 都在电脑上运行，但你的**白板架构草图、真机 UI 报错画面、纸质文档、客户现场 5G 流量下的屏幕报错**都在手机镜头前：
- **AirDrop** 一挂代理/VPN 就断连，且不支持「安卓 ↔ Mac」或「iPhone ↔ Windows」。
- **微信文件传输助手 / Slack** 不仅多出「拍照 → 发送 → 切电脑 → 复制 → 粘贴」5 步磨损，还会压缩小字导致 AI OCR 识别失真，并在第三方服务器留存你的私密照片。

**CamPaste 手机免装 App（扫码一次可添加到手机桌面当原生相机用），拍完 0.3 秒以 2048px 黄金清晰度直贴电脑输入框，全程 `AES-256-GCM` 零知识端到端加密。**

---

## 一键安装

### macOS（推荐：一行命令同时装好菜单栏软件 + 本地 MCP + AI Skill，零弹窗免手动 `xattr`）

```bash
curl -fsSL https://campaste.app/install.sh | bash
```

*(也可直接从 [GitHub Releases](https://github.com/dll-create/campaste/releases/latest) 或 [官网 campaste.app](https://campaste.app/) 下载 `CamPaste-0.1.0-macOS.dmg`。)*

### Windows 10 / 11

- **桌面托盘安装包（`.exe`）**：前往 [GitHub Releases](https://github.com/dll-create/campaste/releases/latest) 或 [campaste.app](https://campaste.app/) 下载 `CamPaste_0.1.0_x64-setup.exe`。
- **PowerShell 轻量后台 + Skill**：
  ```powershell
  irm https://campaste.app/skill.ps1 | iex
  ```

---

## 两种零摩擦用法

1. **拍完自动粘贴**：光标停在任意 AI 终端或 IDE 输入框 → 手机拍照 → 约 0.3 秒自动粘贴进输入框（何时按回车发送由你决定）。
2. **AI 直读模式（忘点输入框也能用）**：本地内置零依赖 MCP 服务与滚动缓存（自动仅保留最近 10 张，绝不占满磁盘）。拍完直接对 AI 说：**「看我刚用手机拍的图」**，AI 即可直接读取。

---

## 隐私与零知识加密架构

- **手机本地加密**：照片在手机浏览器内通过 WebCrypto `AES-256-GCM` 加密，密钥保存在二维码 `#k=` 锚点或通过 `ECDH P-256` 端到端协商，**永不发送给服务端**。
- **阅后即焚内存盲中转**：国内华为云高速节点与海外边缘节点仅在内存中暂存密文块，电脑拉取瞬间（或超时 60 秒）立即清零销毁，不落盘、无法解密。
- 本仓库开源全部本地 CLI 守护进程（[`cli/campaste-cli.mjs`](./cli/campaste-cli.mjs)）、本地 MCP 服务（[`mcp/mcp-server.mjs`](./mcp/mcp-server.mjs)）、Agent Skill（[`skills/campaste/SKILL.md`](./skills/campaste/SKILL.md)）与安装脚本，随时可审计。

---

## 免费额度与终身版

- **免费版（¥0）**：每天免费 **5 张**端到端加密高清传图，长期有效，无需注册账号。
- **CamPaste Pro 终身买断版**：不限次数跨 Wi-Fi / 5G 传图，单个激活码最多绑定 **3 台电脑（Mac + Win 通用）**，一次买断无月费。

👉 **立即访问官网：[https://campaste.app/](https://campaste.app/)**
