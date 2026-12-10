// Fuel group (US-5.5).

import { get } from '../data/clean.js';
import { el, card, kvRow, valueNode, statusPill } from './dom.js';

function gauge(m) {
  const pct = typeof m.value === 'number' ? Math.max(0, Math.min(100, m.value)) : 0;
  const r = 52;
  const c = 2 * Math.PI * r;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 132 132');
  svg.setAttribute('aria-hidden', 'true');
  const ring = (cls, dash) => {
    const s = document.createElementNS(ns, 'circle');
    s.setAttribute('cx', '66'); s.setAttribute('cy', '66'); s.setAttribute('r', String(r));
    s.setAttribute('fill', 'none'); s.setAttribute('stroke-width', '14'); s.setAttribute('stroke-linecap', 'round');
    s.setAttribute('class', cls);
    if (dash != null) s.setAttribute('stroke-dasharray', `${dash} ${c}`);
    return s;
  };
  svg.append(ring('track'));
  // Only trusted values are drawn (US-6.7); a flagged level shows a dashed ring instead.
  if (m.status !== 'ok') svg.append(ring('flagged'));
  else if (pct > 0) svg.append(ring('fill', (pct / 100) * c));
  return el('div', { class: 'gauge', role: 'img', 'aria-label': `Fuel level ${m.text ?? 'no data'}` }, svg,
    el('div', { class: 'center' }, el('div', {}, el('div', { class: 'big num' }, m.status === 'missing' ? '—' : m.text), el('div', { class: 'sub' }, m.status === 'ok' ? 'of capacity' : 'not trusted'))));
}

export function renderFuel({ clean, calc, labels }) {
  const f = clean.fields;
  const m = calc.kpis.fuel;
  return el('div', { id: 'fuel' }, card('Fuel', 'Tank and history',
    el('div', { class: 'gauge-wrap' },
      gauge(m),
      el('div', { class: 'kv', style: { flex: '1' } },
        kvRow('Volume', valueNode(get(f, 'fuel_stats.volume'), labels)),
        kvRow('Capacity', valueNode(get(f, 'fuel_stats.capacity'), labels)),
        kvRow('Sensor raw', valueNode(get(f, 'fuel_stats.raw'), labels)),
        m.status !== 'ok' ? kvRow('Check', statusPill(m.status, labels, m.reason)) : null,
      ),
    ),
    el('div', { class: 'kv' },
      kvRow('Fuel temperature', valueNode(get(f, 'fuel_temperature'), labels, { decimals: 1 })),
      kvRow('Consumption today', valueNode(get(f, 'fuel_consumption_today'), labels)),
      kvRow('Consumption this month', valueNode(get(f, 'fuel_consumption_month'), labels)),
      kvRow('Usage today', valueNode(get(f, 'fuel_stats.usage'), labels)),
      kvRow('Last refill', el('span', {}, valueNode(get(f, 'last_refill_time'), labels), ' · ', valueNode(get(f, 'last_refill_amount'), labels))),
      kvRow('Last theft', el('span', {}, valueNode(get(f, 'last_theft_time'), labels), ' · ', valueNode(get(f, 'last_theft_amount'), labels))),
      kvRow('Total theft', valueNode(get(f, 'total_theft'), labels)),
    ),
  ));
}
