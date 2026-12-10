// Cleaning layer: raw JSON → every value as { value, unit, status, reason, label }.
// Pure functions, no DOM, so the same code runs in the browser and in tests.
//
// Here: DQ-01 missing tokens, DQ-02 text → number, HTML strip, security strip.
// Then rules.js applies DQ-03 … DQ-16 (ranges, stale, node trust, contradictions, codes).

import { applyRules } from './rules.js';

const NUMERIC = /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/;

/** Remove HTML tags, entities left empty, and surrounding whitespace (US-3.9, US-4.2). */
export function stripHtml(text) {
  return String(text)
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Drop keys and values that look like URLs, IP / gateway addresses or keys (US-3.9, NFR-01). */
export function stripSensitive(input, security, dropped = [], path = '') {
  const keyPatterns = security.dropKeyPatterns.map((p) => p.toLowerCase());
  const valuePatterns = security.dropValuePatterns.map((p) => new RegExp(p, 'i'));

  const walk = (node, here) => {
    if (Array.isArray(node)) return node.map((v, i) => walk(v, `${here}[${i}]`));
    if (node && typeof node === 'object') {
      const out = {};
      for (const [k, v] of Object.entries(node)) {
        const lower = k.toLowerCase();
        const at = here ? `${here}.${k}` : k;
        if (keyPatterns.some((p) => lower.includes(p))) { dropped.push({ path: at, reason: 'Sensitive field name' }); continue; }
        out[k] = walk(v, at);
      }
      return out;
    }
    if (typeof node === 'string' && valuePatterns.some((re) => re.test(node))) {
      dropped.push({ path: here, reason: 'Looks like a URL or network address' });
      return null;
    }
    return node;
  };
  return walk(input, path);
}

function labelFor(labels, path) {
  const top = path.replace(/\[\d+\]/g, '');
  return labels.fields[top] ?? labels.fields[top.split('.')[0]] ?? {};
}

/** Turn one scalar into the shared value model (US-3.2, US-3.3, US-3.4). */
export function toValue(raw, path, rules, labels) {
  const meta = labelFor(labels, path);
  const base = { path, label: meta.label ?? path, unit: meta.unit ?? null, raw };

  if (raw === null || raw === undefined) {
    return { ...base, value: null, status: 'missing', reason: 'Field is empty', rule: 'DQ-01' };
  }
  if (typeof raw === 'string') {
    const text = stripHtml(raw);
    if (rules.missingTokens.includes(text)) {
      return { ...base, value: null, status: 'missing', reason: `Sensor sent "${raw}"`, rule: 'DQ-01' };
    }
    if (NUMERIC.test(text)) {
      return { ...base, value: Number(text), status: 'ok', reason: null, coerced: true };
    }
    return { ...base, value: text, status: 'ok', reason: null };
  }
  if (typeof raw === 'number' && !Number.isFinite(raw)) {
    return { ...base, value: null, status: 'missing', reason: 'Not a number', rule: 'DQ-01' };
  }
  return { ...base, value: raw, status: 'ok', reason: null };
}

function cleanNode(raw, path, rules, labels) {
  if (Array.isArray(raw)) return raw.map((v, i) => cleanNode(v, `${path}[${i}]`, rules, labels));
  if (raw && typeof raw === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(raw)) out[k] = cleanNode(v, `${path}.${k}`, rules, labels);
    return out;
  }
  return toValue(raw, path, rules, labels);
}

/**
 * Clean a whole snapshot.
 * @returns {{ fields, legend, alarmsRaw, dropped, issues }}
 */
export function cleanSnapshot(raw, rules, labels) {
  const dropped = [];
  const safe = stripSensitive(raw ?? {}, rules.security, dropped);
  const hidden = new Set([...rules.hiddenFields.legendOnly, ...rules.hiddenFields.notShown]);

  const fields = {};
  for (const [key, v] of Object.entries(safe)) {
    if (key === 'alarms' || hidden.has(key)) continue;
    fields[key] = cleanNode(v, key, rules, labels);
  }

  const legend = safe.power_sources && typeof safe.power_sources === 'object' ? safe.power_sources : {};
  const alarmsRaw = Array.isArray(safe.alarms) ? safe.alarms : [];
  applyRules(fields, { legend, alarmsRaw }, rules);

  return { fields, legend, alarmsRaw, dropped, safe, issues: collectIssues(fields, rules.statusRank) };
}

/** Read a cleaned value by path, e.g. "fuel_stats.volume". Missing path → a "missing" value. */
export function get(fields, path) {
  const node = path.split('.').reduce((n, k) => (n == null ? undefined : n[k]), fields);
  if (node === undefined) {
    return { path, label: path, unit: null, raw: undefined, value: null, status: 'missing', reason: 'Field not in snapshot', rule: 'DQ-01' };
  }
  return node;
}

/** Every value whose status is not "ok", worst first (feeds the data-quality list). */
export function collectIssues(fields, rank = {}) {
  const out = [];
  const walk = (n) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (n && typeof n === 'object' && 'status' in n && 'path' in n) {
      if (n.status !== 'ok') out.push(n);
      return;
    }
    if (n && typeof n === 'object') Object.values(n).forEach(walk);
  };
  walk(fields);
  return out.sort((a, b) => (rank[b.status] ?? 0) - (rank[a.status] ?? 0));
}
