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
