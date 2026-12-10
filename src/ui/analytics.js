// Data analytics panel (US-6.1 … US-6.7). Formulas and source fields under each card.

import { el, card, statusPill, tonePill } from './dom.js';

const TONE_TO_SRC = { batt: 'src-batt', gen: 'src-gen', grid: 'src-grid', solar: 'src-solar' };

function checkPill(check, labels) {
  if (!check) return null;
  if (check.status === 'ok') return tonePill('ok', check.text, '✓');
  return statusPill(check.status, labels, check.text);
}

function metricCard(m, labels, visual) {
  return el('article', { class: 'metric' },
    el('div', { class: 'metric-top' }, el('span', { class: 'metric-label' }, m.label), m.status !== 'ok' ? statusPill(m.status, labels, m.reason) : null),
    el('div', { class: 'metric-big num' }, m.status === 'missing' ? 'No data' : m.text),
    m.secondary ? el('div', { class: 'metric-sub' }, m.secondary) : null,
    visual ?? null,
    m.status !== 'ok' && m.reason ? el('div', { class: 'metric-reason' }, m.reason) : null,
    checkPill(m.check, labels),
    el('div', { class: 'formula' },
      el('div', {}, el('span', { class: 'f-key' }, 'Formula '), m.formula ?? '—'),
      m.sources ? el('div', {}, el('span', { class: 'f-key' }, 'Fields '), m.sources.join(', ')) : null,
    ),
  );
}

/** Horizontal share bar; only trusted (ok) numbers are drawn (US-6.7). */
function shareBar(rows) {
  const drawn = rows.filter((r) => r.status === 'ok' && r.pct > 0);
  return el('div', { class: 'stack', style: { marginTop: '12px' } },
    drawn.map((r) => el('span', { class: TONE_TO_SRC[r.tone] ?? 'src-other', style: { width: `${r.pct}%` }, title: `${r.label} ${r.pct.toFixed(1)}%` })));
}

function meter(pct, trusted) {
  const w = typeof pct === 'number' ? Math.max(0, Math.min(100, pct)) : 0;
  return el('div', { class: `meter ${trusted ? '' : 'meter-flag'}`, style: { marginTop: '12px' }, title: trusted ? `${w.toFixed(0)}%` : 'Not drawn: value is flagged' },
    trusted ? el('span', { style: { width: `${w}%` } }) : null);
}

export function renderAnalytics({ calc, labels }) {
  const { genShare, battery, fuel, solar } = calc.kpis;
  return el('div', { id: 'analytics' }, card('Data analytics', 'From this snapshot',
    el('div', { class: 'metrics' },
      metricCard(genShare, labels, shareBar(calc.runtime.rows)),
      metricCard(battery, labels, shareBar(calc.runtime.rows.filter((r) => r.code === 'BATT').map((r) => ({ ...r })))),
      metricCard(fuel, labels, meter(fuel.value, fuel.status === 'ok')),
      metricCard(solar, labels, meter(solar.value, solar.status === 'ok')),
    ),
    el('p', { class: 'notice' }, 'Single snapshot. Trends cannot be calculated. Shares use tracked time (', calc.runtime.trackedText ?? '—', ' = sum of power_sources_used); flagged values are never drawn as real data.'),
  ));
}
