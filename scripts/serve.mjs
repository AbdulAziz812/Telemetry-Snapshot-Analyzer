// Minimal local server for development.
// - Serves only the folders the dashboard needs; never .env or config/local.json.
// - POST /api/brief forwards { prompt, summary } to the n8n webhook, adding the token from the
//   AI_WEBHOOK_* environment variables (same names as on Vercel), so no secret reaches the browser.
//   Locally they are read from the git-ignored .env file; real environment variables win.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readBrief } from '../src/ai/readBrief.js';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
try { process.loadEnvFile(join(ROOT, '.env')); } catch { /* no .env: use the real environment */ }
const PORT = Number(process.env.PORT) || 5173;
const ALLOWED = ['public', 'src', 'data', 'config', 'prompts'];
const BLOCKED = new Set([join('config', 'local.json')]);
const MAX_BODY = 200 * 1024;
const AI_TIMEOUT_MS = 30000;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon',
};
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
};

const json = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
  res.end(JSON.stringify(body));
};

function readBody(req) {
  return new Promise((ok, fail) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { fail(new Error('too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => ok(Buffer.concat(chunks).toString('utf8')));
    req.on('error', fail);
  });
}

const sameOrigin = (req) => {
  const origin = req.headers.origin;
  if (!origin) return true;
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
};

async function handleBrief(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Use POST' });
  if (!sameOrigin(req)) return json(res, 403, { error: 'Cross-origin requests are not allowed' });

  const webhookUrl = process.env.AI_WEBHOOK_URL;
  const webhookHeader = process.env.AI_WEBHOOK_HEADER || 'X-Brief-Token';
  const webhookToken = process.env.AI_WEBHOOK_TOKEN;
  if (!webhookUrl || !webhookToken) {
    return json(res, 503, { error: 'AI not configured (set AI_WEBHOOK_URL and AI_WEBHOOK_TOKEN in .env)' });
  }

  let body;
  try { body = JSON.parse(await readBody(req)); } catch { return json(res, 400, { error: 'Invalid request' }); }

  // The repo file is the single source of truth for the prompt (FR-62).
  const prompt = await readFile(join(ROOT, 'prompts', 'operator-brief.txt'), 'utf8');
  if (body?.prompt !== prompt) return json(res, 400, { error: 'Prompt does not match prompts/operator-brief.txt' });
  if (!body.summary || typeof body.summary !== 'object') return json(res, 400, { error: 'Summary missing' });

  try {
    const upstream = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [webhookHeader]: webhookToken },
      body: JSON.stringify({ prompt, summary: body.summary }),
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    });
    const data = await upstream.json().catch(() => ({}));
    const got = upstream.ok ? readBrief(data) : null;
    console.log(`[ai] n8n workflow answered HTTP ${upstream.status}${got ? ' with a brief' : ' without a usable brief'}`);
    if (!got) return json(res, 502, { error: data?.error ?? (upstream.ok ? 'AI reply is not in the expected format' : `AI service returned HTTP ${upstream.status}`) });
    return json(res, 200, { brief: got.brief, generatedAt: got.generatedAt ?? new Date().toISOString() });
  } catch (err) {
    return json(res, 504, { error: err.name === 'TimeoutError' ? 'AI service timed out' : 'AI service unreachable' });
  }
}

createServer(async (req, res) => {
  try {
    let path = decodeURIComponent((req.url ?? '/').split('?')[0]);
    if (path === '/api/brief') return await handleBrief(req, res);
    if (path === '/' || path === '/index.html') path = '/public/index.html';
    const rel = normalize(path).replace(/^[/\\]+/, '');
    const top = rel.split(sep)[0];
    const abs = resolve(ROOT, rel);
    if (!ALLOWED.includes(top) || BLOCKED.has(rel) || !abs.startsWith(ROOT + sep)) {
      res.writeHead(404, SECURITY_HEADERS).end('Not found');
      return;
    }
    const file = await readFile(abs);
    res.writeHead(200, { 'Content-Type': TYPES[extname(abs)] ?? 'application/octet-stream', 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
    res.end(file);
  } catch {
    if (!res.headersSent) res.writeHead(404, SECURITY_HEADERS).end('Not found');
  }
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Dashboard running on port ${PORT}`);
});
