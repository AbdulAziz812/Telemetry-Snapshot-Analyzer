// Group flagged values so arrays with one shared problem read as one item. Pure; used by UI and AI summary.

export const STATUS_ORDER = ['invalid', 'untrusted', 'suspicious', 'stale', 'unknown_code', 'missing'];

export const fieldKeyOf = (path) => path.replace(/\[\d+\]/g, '').replace(/\.string\d+$/, '');

export function fieldLabel(path, labels, fallback) {
  const key = fieldKeyOf(path);
  return labels.fields[key]?.label ?? labels.fields[key.split('.')[0]]?.label ?? fallback ?? path;
}

/** Collapse e.g. 16 battery cells with the same reason into one group. Worst first. */
export function groupIssues(issues, labels) {
  const groups = new Map();
  for (const i of issues) {
    const path = fieldKeyOf(i.path);
    const key = `${path}|${i.status}|${i.reason}`;
    if (!groups.has(key)) {
      groups.set(key, { field: fieldLabel(i.path, labels, i.label), path, unit: i.unit, status: i.status, reason: i.reason, rule: i.rule, values: [], extra: new Set() });
    }
    const g = groups.get(key);
    g.values.push(i.raw);
    for (const f of i.flags ?? []) if (f.reason !== i.reason) g.extra.add(f.reason);
  }
  return [...groups.values()].sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status));
}

/**
 * Root problems an operator must check (US-15.11): one per cause, not one per field.
 * Readings untrusted because a node is offline count once per node; the same rule + reason
 * across fields (e.g. three fuel fields read 0) counts once. "No data" is not counted.
 */
export function groupProblems(issues, labels) {
  const out = new Map();
  for (const i of issues) {
    if (i.status === 'missing') continue;
    const node = i.rule === 'DQ-08' ? /^(.*?) node is offline/.exec(i.reason ?? '')?.[1] : null;
    const key = node ? `node|${node}` : `${i.rule}|${i.reason}`;
    if (!out.has(key)) out.set(key, { key, title: node ? `${node} offline` : i.reason, status: i.status, fields: new Set() });
    out.get(key).fields.add(fieldLabel(i.path, labels, i.label));
  }
  return [...out.values()].map((p) => ({ ...p, fields: [...p.fields] }))
    .sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status));
}
