// Get the AI brief (US-8.4 … US-8.6, US-12.6).
// The browser sends { prompt, summary } to the local server at /api/brief; the server adds the
// webhook token from git-ignored config/local.json and forwards to n8n. No secret reaches the browser.

const CACHE_PREFIX = 'brief:v1:';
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

  if (!force) {
    const cached = readCache(key);
    if (cached && isBrief(cached.brief)) return { ...cached, source: 'cache', key };
  }

  let liveError;
  try {
    const res = await fetch('/api/brief', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, summary }),
      signal: AbortSignal.timeout(35000),
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok && isBrief(body.brief)) {
      const value = { brief: body.brief, generatedAt: body.generatedAt ?? new Date().toISOString() };
      writeCache(key, value);
      return { ...value, source: 'live', key };
    }
    liveError = body.error ?? `AI service returned HTTP ${res.status}`;
  } catch (err) {
    liveError = err.name === 'TimeoutError' ? 'AI service timed out' : 'AI service unreachable';
  }

  const saved = await savedBrief(key);
  if (saved) return { brief: saved.brief, generatedAt: saved.generatedAt, source: 'saved', key, liveError };

  throw new Error(liveError);
}
