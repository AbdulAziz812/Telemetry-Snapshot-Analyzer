// Power source and today's runtimes (US-5.3).

import { get } from '../data/clean.js';
import { el, card, kvRow, valueNode, tonePill } from './dom.js';

const TONE_TO_SRC = { batt: 'src-batt', gen: 'src-gen', grid: 'src-grid', solar: 'src-solar' };

export function renderPower({ clean, calc, labels }) {
  const f = clean.fields;
  const { rows, trackedText } = calc.runtime;
  const src = calc.source;

  // Show the three sources the brief asks for, plus any other code that actually ran.
  const main = ['BATT', 'GEN', 'MP'];
  const shown = rows.filter((r) => main.includes(r.code) || (r.sec ?? 0) > 0)
    .sort((a, b) => main.indexOf(a.code) - main.indexOf(b.code));

  const bar = el('div', { class: 'stack', role: 'img', 'aria-label': shown.map((r) => `${r.label} ${r.duration ?? 'no data'}`).join(', ') },
    shown.filter((r) => r.pct > 0).map((r) => el('span', { class: TONE_TO_SRC[r.tone] ?? 'src-other', style: { width: `${r.pct}%` }, title: `${r.label}: ${r.duration} (${r.pct.toFixed(1)}%)` })));

  const legend = el('div', { class: 'legend' }, shown.map((r) => el('div', { class: 'legend-item' },
    el('span', { class: `sw ${TONE_TO_SRC[r.tone] ?? 'src-other'}` }),
    el('div', {}, el('div', { class: 'l-name' }, r.label), el('div', { class: 'l-val num' }, r.duration ?? 'No data')),
  )));

  const genState = get(f, 'genset_state');

  return el('div', { id: 'power' }, card('Power source & runtimes', trackedText ? `Tracked today: ${trackedText}` : null,
    el('div', { class: 'source-now' },
      el('span', { class: 'kpi-icon c-olive', 'aria-hidden': 'true' }, '⚡'),
      el('div', {}, el('div', { class: 'sub' }, 'Current source'), el('div', { class: 'big' }, src.text ?? 'No data')),
      src.status !== 'ok' ? tonePill('code', 'Unknown code', '?') : null,
    ),
    bar,
    legend,
    el('h3', { class: 'subhead' }, 'Today'),
    el('div', { class: 'kv' },
      kvRow('Generator state', valueNode(genState, labels)),
      kvRow('Grid availability', valueNode(get(f, 'power_availability'), labels)),
      kvRow('Grid unavailable', valueNode(get(f, 'power_unavailability'), labels)),
      kvRow('Outages today', valueNode(get(f, 'no_outages'), labels, { decimals: 0 })),
      kvRow('Generator share (reported)', valueNode(get(f, 'gen_runtime_today_per'), labels)),
    ),
  ));
}
