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

function listRecentPhotos(limit = 10) {
  if (!fs.existsSync(INBOX_DIR)) return [];
  return fs
    .readdirSync(INBOX_DIR)
    .filter((f) => /^photo-.*\.(jpg|jpeg|png)$/i.test(f))
    .map((f) => {
      const fullPath = path.join(INBOX_DIR, f);
      const st = fs.statSync(fullPath);
      return { name: f, path: fullPath, mtimeMs: st.mtimeMs, sizeBytes: st.size };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs)
    .slice(0, limit);
}

const TOOLS = [
  {
    name: 'get_latest_phone_photo',
    description:
      "Fetch the latest photo(s) snapped on the user's phone via CamPaste (~/.campaste/inbox).",
    inputSchema: {
      type: 'object',
      properties: {
        count: { type: 'integer', minimum: 1, maximum: 5 },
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
    const count = Math.min(5, Math.max(1, Number(msg.params?.arguments?.count || 1)));
    const photos = listRecentPhotos(count);
    if (!photos.length) {
      send({
        jsonrpc: '2.0',
        id: msg.id,
        result: { content: [{ type: 'text', text: `No phone photos found in ${INBOX_DIR}` }] },
      });
      return;
    }
    const content = [];
    for (const p of photos) {
      content.push({
        type: 'text',
        text: `Phone photo: ${p.path} (${(p.sizeBytes / 1024).toFixed(0)} KB)`,
      });
      content.push({
        type: 'image',
        data: fs.readFileSync(p.path).toString('base64'),
        mimeType: 'image/jpeg',
      });
    }
    send({ jsonrpc: '2.0', id: msg.id, result: { content } });
  } else {
    send({ jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'Method not found' } });
  }
});
