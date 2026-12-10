// Data-quality list (US-7.1 … US-7.3). Groups array cells that share the same problem.

import { el, card, statusPill } from './dom.js';
import { formatNumber } from '../data/format.js';
import { groupIssues, STATUS_ORDER } from '../data/issues.js';

const ORDER = STATUS_ORDER;

function shown(raw) {
  if (raw === null || raw === undefined) return 'empty';
  if (typeof raw === 'number') return formatNumber(raw, 2);
  return String(raw);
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
