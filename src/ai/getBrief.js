// Get the AI brief (US-8.4 … US-8.6, US-12.6).
// The browser sends { prompt, summary } to /api/brief; the server adds the webhook token
// from server-side configuration and forwards to n8n. No secret reaches the browser.

import { checkCoverage } from './coverage.js';

const CACHE_PREFIX = 'brief:v1:';
const LIVE_TRIES = 2; // one retry: when the answer misses alarms or untrusted readings, or the gateway fails
const PROMPT_URL = '/prompts/operator-brief.txt';
const SAVED_URL = '/data/brief.sample.json';

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Cache key: same prompt + same summary → same brief (US-8.6). */
export async function briefKey(prompt, summary) {
  return sha256(`${prompt}\n${JSON.stringify(summary)}`);
}

function readCache(key) {
  try { return JSON.parse(localStorage.getItem(CACHE_PREFIX + key)); } catch { return null; }
}
function writeCache(key, value) {
  try { localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
}

function isBrief(b) {
  return b && ['healthy', 'needs_attention', 'do_not_trust'].every((k) => Array.isArray(b[k]) && b[k].every((x) => typeof x === 'string'));
}

/** A brief saved in the repo for this exact summary, so a reviewer without n8n still sees one. */
async function savedBrief(key) {
  try {
    const res = await fetch(SAVED_URL, { cache: 'no-store' });
    if (!res.ok) return null;
    const saved = await res.json();
    return saved.key === key && isBrief(saved.brief) ? saved : null;
  } catch { return null; }
}

/**
 * @returns {Promise<{ brief, generatedAt, source: 'live'|'cache'|'saved', key }>}
 * Throws Error with a user-safe message when no brief is available.
 */
export async function getBrief(summary, { force = false } = {}) {
  const prompt = await (await fetch(PROMPT_URL, { cache: 'no-store' })).text();
  const key = await briefKey(prompt, summary);

  // A cached brief is reused only if it still covers the alarms and untrusted readings (US-8.7).
  if (!force) {
    const cached = readCache(key);
    if (cached && isBrief(cached.brief) && checkCoverage(cached.brief, summary).ok) return { ...cached, source: 'cache', key };
  }

  // Ask n8n; if the answer misses known alarms or untrusted readings, ask once more.
  // Only a brief that passes the coverage check is cached.
  let liveError;
  let partial = null;
  for (let attempt = 1; attempt <= LIVE_TRIES; attempt++) {
    try {
      const res = await fetch('/api/brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, summary }),
        signal: AbortSignal.timeout(35000),
      });
      const body = await res.json().catch(() => ({}));
      if (!(res.ok && isBrief(body.brief))) {
        liveError = body.error ?? `AI service returned HTTP ${res.status}`;
        if (res.status >= 502) continue; // n8n Cloud gateway errors are often momentary: try once more
        break; // other errors (bad request, not configured) will not change on retry
      }
      const value = { brief: body.brief, generatedAt: body.generatedAt ?? new Date().toISOString() };
      const coverage = checkCoverage(value.brief, summary);
      if (coverage.ok) {
        writeCache(key, value);
        return { ...value, source: 'live', key, attempts: attempt };
      }
      partial = { ...value, source: 'live', key, attempts: attempt, coverage };
    } catch (err) {
      liveError = err.name === 'TimeoutError' ? 'AI service timed out' : 'AI service unreachable';
      break;
    }
  }
  if (partial) return partial; // shown, with empty groups filled from the automatic checks, but not cached

  // n8n failed: fall back to this browser's last good answer for the same snapshot, then the saved sample brief.
  const cached = readCache(key);
  if (cached && isBrief(cached.brief) && checkCoverage(cached.brief, summary).ok) return { ...cached, source: 'cache', key, liveError };

  const saved = await savedBrief(key);
  if (saved) return { brief: saved.brief, generatedAt: saved.generatedAt, source: 'saved', key, liveError };

  throw new Error(liveError);
}
