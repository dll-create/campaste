#!/usr/bin/env node
/**
 * CamPaste Lightweight Zero-Dependency Background Daemon & CLI (~20 KB, 0 npm deps)
 * - Works headless without installing any .dmg / GUI app
 * - Uses ~/.campaste/config.json & ~/.campaste/inbox (100% compatible with CamPaste.app & MCP)
 * - AES-256-GCM E2EE + Ed25519 offline CAM1. Pro license verification + frontmost-window Auto-Paste
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const HOME = os.homedir();
const BASE_DIR = path.join(HOME, '.campaste');
const INBOX_DIR = path.join(BASE_DIR, 'inbox');
const CFG_PATH = path.join(BASE_DIR, 'config.json');
const HELPER_SWIFT = path.join(BASE_DIR, 'mac-helper.swift');
const HELPER_BIN = path.join(BASE_DIR, 'mac-helper');
const QR_PNG = path.join(BASE_DIR, 'pairing-qr.png');
const QR_HTML = path.join(BASE_DIR, 'pairing-qr.html');

const DEFAULT_CN = 'https://cn.campaste.app:9443';
const DEFAULT_GLOBAL = 'https://us.campaste.app';
const LICENSE_PUB_SPKI = 'MCowBQYDK2VwAyEAjkNttKbW0VvaeXGxm2noyWZJXBnZn9iRyBDguJZ5Ifk';

const SWIFT_SRC = `import AppKit
import ApplicationServices
import CoreGraphics
import CoreImage
import ImageIO
import Foundation

let args = CommandLine.arguments
guard args.count >= 3 else { exit(1) }
let cmd = args[1]

let TERMINALS: Set<String> = [
  "com.apple.Terminal", "com.googlecode.iterm2", "dev.warp.Warp-Stable",
  "com.mitchellh.ghostty", "net.kovidgoyal.kitty", "org.alacritty", "co.zeit.hyper"
]
let SKIP: Set<String> = [
  "com.apple.finder", "com.apple.loginwindow", "com.apple.systempreferences",
  "com.apple.systemsettings", "com.apple.Preview"
]

if cmd == "copy" {
  let url = URL(fileURLWithPath: args[2])
  let autoPaste = args.contains("--autopaste")
  guard let raw = try? Data(contentsOf: url),
        let src = CGImageSourceCreateWithData(raw as CFData, nil),
        let cg = CGImageSourceCreateImageAtIndex(src, 0, nil),
        let tiff = NSBitmapImageRep(cgImage: cg).tiffRepresentation(using: .none, factor: 0) else { exit(2) }
  let pb = NSPasteboard.general
  let jt = NSPasteboard.PasteboardType("public.jpeg")
  pb.clearContents()
  pb.declareTypes([.tiff, jt], owner: nil)
  _ = pb.setData(tiff, forType: .tiff)
  _ = pb.setData(raw, forType: jt)
  if autoPaste && AXIsProcessTrusted() {
    let front = NSWorkspace.shared.frontmostApplication
    let bid = front?.bundleIdentifier ?? ""
    if !SKIP.contains(bid) {
      usleep(45_000)
      let useCtrl = TERMINALS.contains(bid)
      if let s = CGEventSource(stateID: .hidSystemState),
         let d = CGEvent(keyboardEventSource: s, virtualKey: 0x09, keyDown: true),
         let u = CGEvent(keyboardEventSource: s, virtualKey: 0x09, keyDown: false) {
        let mask: CGEventFlags = useCtrl ? .maskControl : .maskCommand
        d.flags = mask; u.flags = mask
        d.post(tap: .cghidEventTap); usleep(18_000); u.post(tap: .cghidEventTap)
      }
    }
  }
  exit(0)
} else if cmd == "qr" && args.count >= 4 {
  guard let data = args[2].data(using: .utf8),
        let f = CIFilter(name: "CIQRCodeGenerator") else { exit(2) }
  f.setValue(data, forKey: "inputMessage")
  f.setValue("M", forKey: "inputCorrectionLevel")
  guard let ci = f.outputImage else { exit(3) }

  // Print scannable Unicode half-block QR directly to stdout for terminal users
  let rawExt = ci.extent.integral
  let mw = Int(rawExt.width), mh = Int(rawExt.height)
  let ctx1 = CIContext(options: nil)
  var pix = [UInt8](repeating: 255, count: mw * mh * 4)
  ctx1.render(ci, toBitmap: &pix, rowBytes: mw * 4, bounds: rawExt, format: .RGBA8, colorSpace: CGColorSpaceCreateDeviceRGB())
  func isDark(_ x: Int, _ y: Int) -> Bool {
    if x < 0 || y < 0 || x >= mw || y >= mh { return false }
    // CIImage origin is bottom-left; flip y
    let fy = (mh - 1 - y)
    return pix[(fy * mw + x) * 4] < 128
  }
  let q = 2
  var y = -q
  while y < mh + q {
    var line = "  "
    for x in -q..<(mw + q) {
      let top = isDark(x, y)
      let bot = (y + 1 < mh + q) ? isDark(x, y + 1) : false
      if top && bot { line.append(" ") }
      else if top && !bot { line.append("▄") }
      else if !top && bot { line.append("▀") }
      else { line.append("█") }
    }
    print(line)
    y += 2
  }

  let scaled = ci.transformed(by: CGAffineTransform(scaleX: 10, y: 10))
  let ext = scaled.extent
  let pad: CGFloat = 20
  let w = Int(ext.width + pad * 2), h = Int(ext.height + pad * 2)
  guard let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: w, pixelsHigh: h,
    bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
    colorSpaceName: .calibratedRGB, bytesPerRow: 0, bitsPerPixel: 0) else { exit(4) }
  NSGraphicsContext.saveGraphicsState()
  if let ctx = NSGraphicsContext(bitmapImageRep: rep) {
    NSGraphicsContext.current = ctx
    NSColor.white.setFill()
    NSRect(x: 0, y: 0, width: w, height: h).fill()
    ctx.cgContext.interpolationQuality = .none
    CIContext(cgContext: ctx.cgContext, options: nil).draw(scaled, in: CGRect(x: pad, y: pad, width: ext.width, height: ext.height), from: ext)
  }
  NSGraphicsContext.restoreGraphicsState()
  if let png = rep.representation(using: .png, properties: [:]) {
    try? png.write(to: URL(fileURLWithPath: args[3]))
  }
  exit(0)
} else if cmd == "ax-prompt" {
  let opts = [kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: true] as CFDictionary
  print(AXIsProcessTrustedWithOptions(opts) ? "TRUSTED" : "UNTESTED")
  exit(0)
}
`;

function ensureDirs() {
  fs.mkdirSync(INBOX_DIR, { recursive: true });
}

function ensureMacHelper() {
  if (process.platform !== 'darwin') return false;
  const curSrc = fs.existsSync(HELPER_SWIFT) ? fs.readFileSync(HELPER_SWIFT, 'utf8') : '';
  if (fs.existsSync(HELPER_BIN) && curSrc === SWIFT_SRC) return true;
  try {
    fs.writeFileSync(HELPER_SWIFT, SWIFT_SRC, 'utf8');
    execFileSync('/usr/bin/swiftc', ['-O', HELPER_SWIFT, '-o', HELPER_BIN], { stdio: 'ignore' });
    fs.chmodSync(HELPER_BIN, 0o755);
    return true;
  } catch {
    return false;
  }
}

function loadConfig() {
  ensureDirs();
  if (fs.existsSync(CFG_PATH)) {
    try {
      const c = JSON.parse(fs.readFileSync(CFG_PATH, 'utf8'));
      if (c.room_id && c.key_b64) {
        c.device_hash = c.device_hash || 'dev_' + crypto.randomBytes(10).toString('hex');
        c.auto_paste = c.auto_paste !== false;
        c.region_mode = c.region_mode || 'auto';
        c.cn_url = c.cn_url || DEFAULT_CN;
        c.global_url = c.global_url || DEFAULT_GLOBAL;
        return c;
      }
    } catch {}
  }
  const cfg = {
    room_id: crypto.randomBytes(16).toString('hex'),
    key_b64: crypto.randomBytes(32).toString('base64url'),
    device_hash: 'dev_' + crypto.randomBytes(10).toString('hex'),
    license_key: null,
    auto_paste: true,
    region_mode: 'auto',
    cn_url: DEFAULT_CN,
    global_url: DEFAULT_GLOBAL,
    ui_lang: '',
  };
  saveConfig(cfg);
  return cfg;
}

function saveConfig(cfg) {
  ensureDirs();
  fs.writeFileSync(CFG_PATH, JSON.stringify(cfg, null, 2) + '\n', { mode: 0o600 });
}

function verifyLicenseOffline(licStr) {
  if (!licStr) return { valid: false, reason: 'empty' };
  const parts = licStr.trim().split('.');
  if (parts.length !== 3 || (parts[0] !== 'CAM1' && parts[0] !== 'SNAP1')) {
    return { valid: false, reason: 'invalid_format' };
  }
  try {
    const pubKey = crypto.createPublicKey({
      key: Buffer.from(LICENSE_PUB_SPKI, 'base64url'),
      format: 'der',
      type: 'spki',
    });
    const ok = crypto.verify(
      null,
      Buffer.from(parts[1], 'utf8'),
      pubKey,
      Buffer.from(parts[2], 'base64url')
    );
    if (!ok) return { valid: false, reason: 'bad_signature' };
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.exp && payload.exp > 0 && nowSec > payload.exp) {
      return { valid: false, reason: 'expired' };
    }
    return { valid: true, payload };
  } catch (e) {
    return { valid: false, reason: e.message };
  }
}

function keyFingerprint(keyB64) {
  const raw = Buffer.from(keyB64, 'base64url');
  const hex = crypto.createHash('sha256').update(raw).digest('hex').slice(0, 6).toUpperCase();
  return `${hex.slice(0, 3)}-${hex.slice(3)}`;
}

function computeClipTicket(keyB64, roomId) {
  const raw = Buffer.from(keyB64, 'base64url');
  const suffix = Buffer.from(`:campaste-webclip-v1:${roomId}`, 'utf8');
  return crypto.createHash('sha256').update(Buffer.concat([raw, suffix])).digest().subarray(0, 12).toString('base64url');
}

function handlePairSyncEcdh(wireBuf, keyB64, roomId) {
  const msg = JSON.parse(wireBuf.toString('utf8'));
  const expectedT = computeClipTicket(keyB64, roomId);
  if (!msg.t || msg.t !== expectedT) {
    throw new Error('Invalid pairing ticket');
  }
  const peerPub = Buffer.from(String(msg.pub || ''), 'base64url');
  if (peerPub.length !== 65 || peerPub[0] !== 0x04) {
    throw new Error('Invalid P-256 public key');
  }
  const ecdh = crypto.createECDH('prime256v1');
  const deskPub = ecdh.generateKeys();
  const shared = ecdh.computeSecret(peerPub);
  const wrapKey = crypto
    .createHash('sha256')
    .update(Buffer.concat([shared, Buffer.from('campaste-ecdh-wrap-v1', 'utf8')]))
    .digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', wrapKey, iv);
  const rawKey = Buffer.from(keyB64, 'base64url');
  const ct = Buffer.concat([cipher.update(rawKey), cipher.final(), cipher.getAuthTag()]);
  return {
    deskPub: deskPub.toString('base64url'),
    iv: iv.toString('base64url'),
    ct: ct.toString('base64url'),
  };
}

function pickRelayUrl(cfg) {
  if (cfg.region_mode === 'cn') return cfg.cn_url;
  if (cfg.region_mode === 'global') return cfg.global_url;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  if (/Shanghai|Chongqing|Beijing|Harbin|Urumqi/i.test(tz)) return cfg.cn_url;
  return cfg.global_url;
}

function pruneInbox(keep = 10) {
  const files = fs
    .readdirSync(INBOX_DIR)
    .filter((f) => f.startsWith('photo-') && f.endsWith('.jpg'))
    .map((f) => ({ f, t: fs.statSync(path.join(INBOX_DIR, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t);
  for (const item of files.slice(keep)) {
    try { fs.unlinkSync(path.join(INBOX_DIR, item.f)); } catch {}
  }
}

function decryptFrame(wireBuf, keyB64) {
  if (wireBuf.length < 29) throw new Error('Packet too short');
  const key = Buffer.from(keyB64, 'base64url');
  const iv = wireBuf.subarray(0, 12);
  const tag = wireBuf.subarray(wireBuf.length - 16);
  const ct = wireBuf.subarray(12, wireBuf.length - 16);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(ct), decipher.final()]);
  const metaLen = plain.readUInt32BE(0);
  if (4 + metaLen >= plain.length) throw new Error('Bad frame header');
  const jpeg = plain.subarray(4 + metaLen);
  return jpeg;
}

function isGuiAppRunning() {
  if (process.platform !== 'darwin') return false;
  const r = spawnSync('/usr/bin/pgrep', ['-f', '/Applications/CamPaste.app/Contents/MacOS/CamPaste'], { stdio: 'ignore' });
  return r.status === 0;
}

function copyAndAutoPaste(outFile, autoPaste) {
  if (process.platform === 'darwin') {
    if (ensureMacHelper()) {
      const args = ['copy', outFile];
      if (autoPaste) args.push('--autopaste');
      spawnSync(HELPER_BIN, args, { stdio: 'ignore' });
      return;
    }
    const osa = autoPaste
      ? `set the clipboard to (read (POSIX file ${JSON.stringify(outFile)}) as JPEG picture)\ndelay 0.05\ntell application "System Events" to keystroke "v" using command down`
      : `set the clipboard to (read (POSIX file ${JSON.stringify(outFile)}) as JPEG picture)`;
    spawnSync('/usr/bin/osascript', ['-e', osa], { stdio: 'ignore' });
  } else if (process.platform === 'win32') {
    const ps = `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $img=[System.Drawing.Image]::FromFile(${JSON.stringify(outFile)}); [System.Windows.Forms.Clipboard]::SetImage($img); $img.Dispose();` +
      (autoPaste ? ' Start-Sleep -Milliseconds 50; [System.Windows.Forms.SendKeys]::SendWait("^v");' : '');
    spawnSync('powershell.exe', ['-NoProfile', '-Sta', '-Command', ps], { stdio: 'ignore' });
  }
}

let lastSavedMs = 0;
let lastPasteAt = 0;
const MIN_PASTE_GAP_MS = 550;

function nextUniquePhotoMs() {
  const now = Date.now();
  lastSavedMs = Math.max(now, lastSavedMs + 1);
  return lastSavedMs;
}

async function runDaemon() {
  if (ensureMacHelper() && !isGuiAppRunning()) {
    spawnSync(HELPER_BIN, ['ax-prompt'], { stdio: 'ignore' });
  }
  console.log('[CamPaste Daemon] Running background E2EE auto-paste listener...');
  while (true) {
    if (isGuiAppRunning()) {
      await new Promise((r) => setTimeout(r, 5000));
      continue;
    }
    const cfg = loadConfig();
    const base = pickRelayUrl(cfg).replace(/\/+$/, '');
    const pullUrl = `${base}/api/relay/${cfg.room_id}/pull`;
    try {
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), 31000);
      const headers = { 'X-Device-Hash': cfg.device_hash, 'Cache-Control': 'no-store' };
      if (cfg.license_key) headers['X-Snap-License'] = cfg.license_key;
      const resp = await fetch(pullUrl, { headers, signal: ac.signal });
      clearTimeout(timer);

      if (resp.status === 204) continue;
      if (resp.status === 200) {
        const blobId = resp.headers.get('x-blob-id') || '';
        const relayKind = resp.headers.get('x-relay-kind') || 'photo';
        const wire = Buffer.from(await resp.arrayBuffer());
        if (relayKind === 'pair-sync') {
          try {
            const sync = handlePairSyncEcdh(wire, cfg.key_b64, cfg.room_id);
            if (blobId) {
              await fetch(`${base}/api/relay/${cfg.room_id}/ack/${blobId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ack: true, sync }),
              });
            }
          } catch (syncErr) {
            if (blobId) {
              await fetch(`${base}/api/relay/${cfg.room_id}/ack/${blobId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ack: false, error: syncErr.message }),
              }).catch(() => {});
            }
          }
          continue;
        }
        try {
          const jpeg = decryptFrame(wire, cfg.key_b64);
          const outFile = path.join(INBOX_DIR, `photo-${nextUniquePhotoMs()}.jpg`);
          const latestFile = path.join(INBOX_DIR, 'latest.jpg');
          fs.writeFileSync(outFile, jpeg);
          fs.writeFileSync(latestFile, jpeg);
          pruneInbox(20);

          if (cfg.auto_paste && lastPasteAt > 0) {
            const gap = Date.now() - lastPasteAt;
            if (gap < MIN_PASTE_GAP_MS) {
              await new Promise((r) => setTimeout(r, MIN_PASTE_GAP_MS - gap));
            }
          }
          copyAndAutoPaste(outFile, cfg.auto_paste);
          if (cfg.auto_paste) lastPasteAt = Date.now();
          if (blobId) {
            await fetch(`${base}/api/relay/${cfg.room_id}/ack/${blobId}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ack: true }),
            });
          }
        } catch (decErr) {
          if (blobId) {
            await fetch(`${base}/api/relay/${cfg.room_id}/ack/${blobId}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ack: false, error: decErr.message }),
            }).catch(() => {});
          }
        }
      } else {
        await new Promise((r) => setTimeout(r, 1500));
      }
    } catch {
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

const cmd = process.argv[2] || 'qr';

if (cmd === 'daemon') {
  runDaemon();
} else if (cmd === 'qr') {
  const cfg = loadConfig();
  const base = pickRelayUrl(cfg).replace(/\/+$/, '');
  const ticket = computeClipTicket(cfg.key_b64, cfg.room_id);
  const url = `${base}/r/${cfg.room_id}?t=${ticket}#k=${cfg.key_b64}`;
  const fp = keyFingerprint(cfg.key_b64);
  console.log(`✅ CamPaste Pairing Ready (Pair ID: ${fp})`);
  console.log(`   Route : ${base}`);
  console.log(`   Link  : ${url}`);
  if (ensureMacHelper()) {
    console.log('');
    spawnSync(HELPER_BIN, ['qr', url, QR_PNG], { stdio: 'inherit' });
    console.log('');
    spawnSync(HELPER_BIN, ['ax-prompt'], { stdio: 'ignore' });
    const pngB64 = fs.existsSync(QR_PNG) ? fs.readFileSync(QR_PNG).toString('base64') : '';
    if (pngB64) {
      fs.writeFileSync(
        QR_HTML,
        `<!doctype html><html><head><meta charset="utf-8"><title>CamPaste 扫码配对 (${fp})</title></head><body style="background:#161618;color:#f5f5f7;font-family:-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;min-height:92vh;margin:0"><div style="background:#202024;border:1px solid #323238;border-radius:16px;padding:28px;text-align:center;max-width:340px"><h2 style="margin:0 0 8px;font-size:19px">CamPaste 手机扫码配对</h2><p style="color:#a1a1aa;font-size:13px;margin:0 0 16px">用手机系统相机扫码一次，拍完自动贴入电脑当前输入框</p><img src="data:image/png;base64,${pngB64}" width="210" height="210" style="border-radius:10px;background:#fff;padding:6px"><div style="margin-top:14px;font-family:ui-monospace,monospace;font-size:12.5px;color:#a1a1aa">配对码: <b style="color:#fff">${fp}</b></div></div></body></html>`
      );
      if (!process.argv.includes('--no-open')) {
        spawnSync('open', [QR_HTML], { stdio: 'ignore' });
      }
    }
  }
} else if (cmd === 'activate') {
  const key = (process.argv[3] || '').trim();
  const check = verifyLicenseOffline(key);
  if (!check.valid) {
    console.error(`❌ 激活码无效 (${check.reason})`);
    process.exit(1);
  }
  const cfg = loadConfig();
  cfg.license_key = key;
  saveConfig(cfg);
  console.log(`🎉 CamPaste Pro 已激活 (#${check.payload.lid} · 无限次跨网秒贴)!`);
} else if (cmd === 'route') {
  const mode = process.argv[3] || 'auto';
  if (!['auto', 'cn', 'global'].includes(mode)) {
    console.error('Usage: campaste route auto|cn|global');
    process.exit(1);
  }
  const cfg = loadConfig();
  cfg.region_mode = mode;
  saveConfig(cfg);
  console.log(`✅ Route mode set to: ${mode} (${pickRelayUrl(cfg)})`);
} else if (cmd === 'status') {
  const cfg = loadConfig();
  const base = pickRelayUrl(cfg).replace(/\/+$/, '');
  const lic = cfg.license_key ? verifyLicenseOffline(cfg.license_key) : { valid: false };
  const r = await fetch(`${base}/api/relay/${cfg.room_id}/status`).then((x) => x.json()).catch(() => null);
  console.log(JSON.stringify({
    pairId: keyFingerprint(cfg.key_b64),
    route: base,
    desktopOnline: r?.desktopOnline ?? false,
    tier: lic.valid ? 'pro' : (r?.tier || 'free'),
    usedToday: r?.usedToday ?? 0,
    dailyLimit: r?.dailyLimit ?? 5,
    upgradeUrl: 'https://campaste.app/?src=cli#purchase',
    inboxDir: INBOX_DIR,
  }, null, 2));
} else if (cmd === 'upgrade' || cmd === 'buy') {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  const isCn = /Shanghai|Chongqing|Beijing|Harbin|Urumqi/i.test(tz);
  const buyUrl = isCn ? 'https://campaste.app/zh-cn/?src=cli#purchase' : 'https://campaste.app/?src=cli#purchase';
  console.log('Opening CamPaste Pro Launch Special checkout:', buyUrl);
  if (process.platform === 'darwin') spawnSync('open', [buyUrl], { stdio: 'ignore' });
  else if (process.platform === 'win32') spawnSync('cmd', ['/c', 'start', '', buyUrl], { stdio: 'ignore' });
} else {
  console.log('Usage: campaste qr | status | upgrade | activate <CAM1.xxx> | route <auto|cn|global> | daemon');
}
