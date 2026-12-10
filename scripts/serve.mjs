// Minimal static server for local use: `npm start` → http://localhost:5173
// Serves only the folders the dashboard needs; never config/local.json.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PORT = Number(process.env.PORT) || 5173;
const ALLOWED = ['public', 'src', 'data', 'config', 'prompts'];
const BLOCKED = new Set([join('config', 'local.json')]);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon',
};

createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path === '/' || path === '/index.html') path = '/public/index.html';
    const rel = normalize(path).replace(/^[/\\]+/, '');
    const top = rel.split(sep)[0];
    const abs = resolve(ROOT, rel);
    if (!ALLOWED.includes(top) || BLOCKED.has(rel) || !abs.startsWith(ROOT + sep)) {
      res.writeHead(404).end('Not found');
      return;
    }
    const body = await readFile(abs);
    res.writeHead(200, { 'Content-Type': TYPES[extname(abs)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Dashboard running at http://localhost:${PORT}`);
});
