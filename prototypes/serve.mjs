// Static server for the design prototypes only (separate from the dashboard server).
// Serves /prototypes/* and /public/styles/* from the repo root on port 5180.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PORT = Number(process.env.PORT) || 5180;
const ALLOWED = [join('prototypes'), join('public', 'styles')];
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };

createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/' || path === '/prototypes' || path === '/prototypes/') path = '/prototypes/index.html';
  const rel = normalize(path).replace(/^[\\/]+/, '');
  const file = resolve(ROOT, rel);
  const ok = file.startsWith(ROOT + sep) && ALLOWED.some((a) => rel.startsWith(a + sep)) && TYPES[extname(file)];
  if (!ok) { res.writeHead(404).end('Not found'); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)], 'Cache-Control': 'no-store' }).end(body);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(PORT, () => console.log(`Prototypes on http://localhost:${PORT}/prototypes/`));
