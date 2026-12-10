// KPI row: power now, generator share, battery runtime, fuel level, solar strings (US-5.8).

import { el, statusPill } from './dom.js';

const ICONS = {
  powerNow: ['⚡', 'c-olive'],
  genShare: ['⚙', 'c-primary'],
  battery: ['▮', 'c-green'],
  fuel: ['⛽', 'c-pink'],
  solar: ['☀', 'c-purple'],
};

function kpiCard(m, labels) {
  const [icon, color] = ICONS[m.key] ?? ['•', 'c-cyan'];
  const value = m.status === 'missing' ? 'No data' : m.text;
  return el('article', { class: 'card kpi', title: m.formula ? `Formula: ${m.formula}` : null },
    el('div', { class: 'kpi-top' }, m.label, el('span', { class: `kpi-icon ${color}`, 'aria-hidden': 'true' }, icon)),
    el('div', { class: 'kpi-value' },
      el('span', { class: 'big num' }, value),
      m.status !== 'ok' ? statusPill(m.status, labels, m.reason) : null,
    ),
    el('div', { class: 'kpi-foot' }, m.secondary ?? m.reason ?? ''),
  );
}

export function renderKpis({ calc, labels }) {
  const order = ['powerNow', 'genShare', 'battery', 'fuel', 'solar'];
  return el('div', { class: 'kpis' }, order.map((k) => kpiCard(calc.kpis[k], labels)));
}
