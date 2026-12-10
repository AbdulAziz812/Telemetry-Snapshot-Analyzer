// Data-quality list (US-7.1 … US-7.3). Groups array cells that share the same problem.

import { el, card, statusPill } from './dom.js';
import { formatNumber } from '../data/format.js';

const ORDER = ['invalid', 'untrusted', 'suspicious', 'stale', 'unknown_code', 'missing'];

function baseLabel(issue, labels) {
  const top = issue.path.replace(/\[\d+\]/g, '').replace(/\.string\d+$/, '');
  return labels.fields[top]?.label ?? labels.fields[top.split('.')[0]]?.label ?? issue.label ?? issue.path;
}

function shown(raw) {
  if (raw === null || raw === undefined) return 'empty';
  if (typeof raw === 'number') return formatNumber(raw, 2);
  return String(raw);
}

/** Collapse e.g. 16 battery cells with the same reason into one row. */
export function groupIssues(issues, labels) {
  const groups = new Map();
  for (const i of issues) {
    const fieldKey = i.path.replace(/\[\d+\]/g, '').replace(/\.string\d+$/, '');
    const key = `${fieldKey}|${i.status}|${i.reason}`;
    if (!groups.has(key)) groups.set(key, { field: baseLabel(i, labels), path: fieldKey, status: i.status, reason: i.reason, rule: i.rule, values: [], extra: new Set() });
    const g = groups.get(key);
    g.values.push(i.raw);
    for (const f of i.flags ?? []) if (f.reason !== i.reason) g.extra.add(f.reason);
  }
  return [...groups.values()].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
}

export function renderDataQuality({ clean, labels }) {
  const groups = groupIssues(clean.issues, labels);
  const counts = ORDER.map((s) => [s, clean.issues.filter((i) => i.status === s).length]).filter(([, n]) => n > 0);

  const summary = el('div', { class: 'dq-counts' }, counts.map(([s, n]) => el('span', { class: 'dq-count' }, statusPill(s, labels), el('strong', { class: 'num' }, String(n)))));

  const rows = groups.length
    ? groups.map((g) => {
        const uniq = [...new Set(g.values.map(shown))];
        const value = g.values.length > 1 ? `${uniq.slice(0, 3).join(', ')}${uniq.length > 3 ? '…' : ''} (${g.values.length} values)` : uniq[0];
        return el('tr', {},
          el('td', {}, el('div', { class: 'dq-field' }, g.field), el('div', { class: 'dq-path' }, g.path)),
          el('td', { class: 'num' }, value),
          el('td', {}, statusPill(g.status, labels, g.reason)),
          el('td', { class: 'dq-reason' }, g.reason, g.extra.size ? el('div', { class: 'dq-extra' }, `Also: ${[...g.extra].join('; ')}`) : null),
          el('td', { class: 'num dq-rule' }, g.rule ?? ''),
        );
      })
    : [el('tr', {}, el('td', { colspan: 5, class: 'empty' }, 'No data-quality issues found'))];

  return el('div', { id: 'quality' }, card('Data quality', el('span', { class: 'sub' }, `${clean.issues.length} flagged values in ${groups.length} groups`),
    summary,
    el('div', { class: 'table-wrap' }, el('table', { class: 'tbl tbl-wrap' },
      el('thead', {}, el('tr', {}, ['Field', 'Value', 'Status', 'Reason', 'Rule'].map((h) => el('th', {}, h)))),
      el('tbody', {}, rows),
    )),
    clean.dropped.length ? el('p', { class: 'notice' }, `${clean.dropped.length} sensitive field(s) removed before display: ${clean.dropped.map((d) => d.path).join(', ')}.`) : null,
  ));
}
