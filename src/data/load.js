// Loading layer. The only file that changes when the live feed replaces the snapshot (NFR-07).

export const SNAPSHOT_URL = '/data/snapshot.json';

async function fetchJson(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Could not load ${url} (HTTP ${res.status})`);
  return res.json();
}

/** Rules and labels drive all cleaning and display (US-3.1). */
export async function loadConfig() {
  const [rules, labels] = await Promise.all([
    fetchJson('/config/rules.json'),
    fetchJson('/config/labels.json'),
  ]);
  return { rules, labels };
}

/** Fetch the snapshot exactly like an API response (US-2.1). */
export async function loadSnapshot(url = SNAPSHOT_URL) {
  const data = await fetchJson(url);
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Invalid file. Expected telemetry format.');
  }
  return { data, source: url.split('/').pop(), loadedAt: new Date() };
}
