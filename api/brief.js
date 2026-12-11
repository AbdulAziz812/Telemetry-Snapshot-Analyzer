import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readBrief } from '../src/ai/readBrief.js';

const MAX_BODY = 200 * 1024;
const AI_TIMEOUT_MS = 30000;
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
};

const reply = (res, status, body) => {
  Object.entries(SECURITY_HEADERS).forEach(([key, value]) => res.setHeader(key, value));
  res.status(status).json(body);
};

function isSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return reply(res, 405, { error: 'Use POST' });
  if (!isSameOrigin(req)) return reply(res, 403, { error: 'Cross-origin requests are not allowed' });

  const webhookUrl = process.env.AI_WEBHOOK_URL;
  const webhookHeader = process.env.AI_WEBHOOK_HEADER || 'X-Brief-Token';
  const webhookToken = process.env.AI_WEBHOOK_TOKEN;
  if (!webhookUrl || !webhookToken) return reply(res, 503, { error: 'AI is not configured' });

  const body = req.body;
  if (!body || typeof body !== 'object' || JSON.stringify(body).length > MAX_BODY) {
    return reply(res, 400, { error: 'Invalid or oversized request' });
  }

  const prompt = await readFile(join(process.cwd(), 'prompts', 'operator-brief.txt'), 'utf8');
  if (body.prompt !== prompt) return reply(res, 400, { error: 'Prompt does not match the repository prompt' });
  if (!body.summary || typeof body.summary !== 'object' || Array.isArray(body.summary)) {
    return reply(res, 400, { error: 'Summary missing' });
  }

  try {
    const upstream = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [webhookHeader]: webhookToken },
      body: JSON.stringify({ prompt, summary: body.summary }),
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    });
    const data = await upstream.json().catch(() => ({}));
    const got = upstream.ok ? readBrief(data) : null;
    if (!got) {
      return reply(res, 502, { error: data?.error || (upstream.ok ? 'AI reply is not in the expected format' : `AI service returned HTTP ${upstream.status}`) });
    }
    return reply(res, 200, { brief: got.brief, generatedAt: got.generatedAt || new Date().toISOString() });
  } catch (error) {
    return reply(res, 504, { error: error.name === 'TimeoutError' ? 'AI service timed out' : 'AI service unreachable' });
  }
}
