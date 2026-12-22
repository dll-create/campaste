#!/usr/bin/env node
/**
 * CamPaste Local MCP Server (reads ~/.campaste/inbox)
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';

const INBOX_DIR =
  process.env.CAMPASTE_INBOX || path.join(os.homedir(), '.campaste', 'inbox');

function listRecentPhotos(limit = 20) {
  if (!fs.existsSync(INBOX_DIR)) return [];
  return fs
    .readdirSync(INBOX_DIR)
    .filter((f) => /^photo-.*\.(jpg|jpeg|png)$/i.test(f))
    .map((f) => {
      const fullPath = path.join(INBOX_DIR, f);
      const st = fs.statSync(fullPath);
      const m = f.match(/^photo-(\d+)/);
      const orderMs = m ? Number(m[1]) : st.mtimeMs;
      return { name: f, path: fullPath, mtimeMs: st.mtimeMs, orderMs, sizeBytes: st.size };
    })
    .sort((a, b) => b.orderMs - a.orderMs)
    .slice(0, limit);
}

function selectRecentBurstOrCount(explicitCount) {
  const all = listRecentPhotos(20);
  if (!all.length) return [];
  if (typeof explicitCount === 'number' && Number.isFinite(explicitCount) && explicitCount >= 1) {
    const n = Math.min(10, Math.max(1, Math.floor(explicitCount)));
    return all.slice(0, n).reverse();
  }
  // Auto-detect multi-photo burst: include consecutive photos sent within 15s of each other (up to 10)
  const burst = [all[0]];
  for (let i = 1; i < all.length && burst.length < 10; i++) {
    if (burst[burst.length - 1].orderMs - all[i].orderMs <= 15000) {
      burst.push(all[i]);
    } else {
      break;
    }
  }
  return burst.reverse();
}

const TOOLS = [
  {
    name: 'get_latest_phone_photo',
    description:
      "Fetch the latest photo or multi-photo burst snapped on the user's phone via CamPaste (~/.campaste/inbox). Omit `count` to automatically receive the entire latest burst when multiple photos were sent together.",
    inputSchema: {
      type: 'object',
      properties: {
        count: { type: 'integer', minimum: 1, maximum: 10 },
      },
      additionalProperties: false,
    },
  },
];

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + '\n');
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });
rl.on('line', (line) => {
  const t = line.trim();
  if (!t.startsWith('{')) return;
  let msg;
  try {
    msg = JSON.parse(t);
  } catch {
    return;
  }
  if (msg.id === undefined || msg.id === null) return;

  if (msg.method === 'initialize') {
    send({
      jsonrpc: '2.0',
      id: msg.id,
      result: {
        protocolVersion: msg.params?.protocolVersion || '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'campaste', version: '1.0.0' },
      },
    });
  } else if (msg.method === 'ping') {
    send({ jsonrpc: '2.0', id: msg.id, result: {} });
  } else if (msg.method === 'tools/list') {
    send({ jsonrpc: '2.0', id: msg.id, result: { tools: TOOLS } });
  } else if (msg.method === 'tools/call' && msg.params?.name === 'get_latest_phone_photo') {
    const rawCount = msg.params?.arguments?.count;
    const explicitCount = rawCount !== undefined && rawCount !== null ? Number(rawCount) : undefined;
    const photos = selectRecentBurstOrCount(explicitCount);
    if (!photos.length) {
      send({
        jsonrpc: '2.0',
        id: msg.id,
        result: { content: [{ type: 'text', text: `No phone photos found in ${INBOX_DIR}` }] },
      });
      return;
    }
    const content = [];
    photos.forEach((p, idx) => {
      const tag = photos.length > 1 ? `Phone photo (${idx + 1}/${photos.length})` : 'Phone photo';
      content.push({
        type: 'text',
        text: `${tag}: ${p.path} (${(p.sizeBytes / 1024).toFixed(0)} KB)`,
      });
      content.push({
        type: 'image',
        data: fs.readFileSync(p.path).toString('base64'),
        mimeType: 'image/jpeg',
      });
    });
    send({ jsonrpc: '2.0', id: msg.id, result: { content } });
  } else {
    send({ jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'Method not found' } });
  }
});
