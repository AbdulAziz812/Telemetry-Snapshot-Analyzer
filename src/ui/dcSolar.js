// DC bus and solar group (US-5.4).

import { get } from '../data/clean.js';
import { formatNumber } from '../data/format.js';
import { el, card, kvRow, valueNode, statusPill } from './dom.js';

function duBars(values) {
  const max = Math.max(...values.map((v) => (typeof v.value === 'number' ? Math.abs(v.value) : 0)), 1);
  return el('div', {},
    el('div', { class: 'bars' }, values.map((v) => el('div', { class: 'bar-col' },
      el('span', { class: 'bar-val num' }, typeof v.value === 'number' ? `${formatNumber(v.value, 2)} A` : 'No data'),
      el('div', { class: `bar ${typeof v.value === 'number' ? '' : 'flag'}`, style: { height: `${typeof v.value === 'number' ? Math.max((Math.abs(v.value) / max) * 100, 2) : 30}%` } }),
    ))),
    el('div', { class: 'bar-labels' }, values.map((v) => el('span', {}, (v.label ?? v.path).replace(' current', '')))),
  );
}

function tenantTable(f, labels) {
  const cur = get(f, 'tenent_module_dci');
  const kw = get(f, 'kw_tenent_module_dci');
  const tkw = get(f, 'tentnt_kw');
  const n = Math.max(...[cur, kw, tkw].map((a) => (Array.isArray(a) ? a.length : 0)));
  if (!n) return el('p', { class: 'empty' }, 'No tenant module data');
  const cell = (arr, i, d) => (Array.isArray(arr) && arr[i] ? valueNode(arr[i], labels, { decimals: d }) : el('span', { class: 'nodata' }, 'No data'));
  return el('div', { class: 'table-wrap' }, el('table', { class: 'tbl' },
    el('thead', {}, el('tr', {}, el('th', {}, 'Module'), el('th', {}, 'Current'), el('th', {}, 'Module kW'), el('th', {}, 'Tenant kW'))),
    el('tbody', {}, Array.from({ length: n }, (_, i) => el('tr', {},
      el('td', {}, `M${i + 1}`), el('td', {}, cell(cur, i, 2)), el('td', {}, cell(kw, i, 2)), el('td', {}, cell(tkw, i, 3)),
    ))),
  ));
}

function batteryStrings(f, labels) {
  const strings = get(f, 'battery_strings_v');
  const bam2 = get(f, 'bam2_string4');
  const rows = [];
  if (strings && typeof strings === 'object' && !('status' in strings)) {
    for (const [name, cells] of Object.entries(strings)) rows.push([name.replace('string', 'String '), cells]);
  }
  if (Array.isArray(bam2)) rows.push(['BAM2 string 4', bam2]);
  if (!rows.length) return el('p', { class: 'empty' }, 'No battery string data');
  const width = Math.max(...rows.map(([, c]) => (Array.isArray(c) ? c.length : 0)));
  return el('div', { class: 'table-wrap' }, el('table', { class: 'tbl' },
    el('thead', {}, el('tr', {}, el('th', {}, 'String'), Array.from({ length: width }, (_, i) => el('th', {}, `Cell ${i + 1}`)))),
    el('tbody', {}, rows.map(([name, cells]) => el('tr', {}, el('td', {}, name),
      Array.from({ length: width }, (_, i) => el('td', {}, Array.isArray(cells) && cells[i] ? valueNode(cells[i], labels) : el('span', { class: 'nodata' }, '—'))),
    ))),
  ));
}

export function renderDcSolar({ clean, calc, labels }) {
  const f = clean.fields;
  const solar = calc.kpis.solar;
  const du = ['du1_total_current', 'du2_total_current', 'du3_total_current'].map((k) => get(f, k));

  return el('div', { id: 'dc' }, card('DC bus & solar', '48 V DC system',
    el('div', { class: 'grid-2 even' },
      el('div', {},
        el('h3', { class: 'subhead' }, 'DC bus'),
        el('div', { class: 'kv' },
          kvRow('DC bus voltage', valueNode(get(f, 'dc_voltage'), labels)),
          kvRow('System voltage', valueNode(get(f, 'systemVoltage'), labels)),
          kvRow('Battery bank voltage', valueNode(get(f, 'battery_bank_voltage'), labels)),
          kvRow('Tenant DC voltage', valueNode(get(f, 'tbv_rectifier_tenent_dc_voltage'), labels)),
          kvRow('Load current', valueNode(get(f, 'rectifier_load_i'), labels, { decimals: 1 })),
          kvRow('Battery current', valueNode(get(f, 'rectifier_battery_i'), labels, { decimals: 1 })),
          kvRow('Rectifier current', valueNode(get(f, 'rectifier_current'), labels)),
          kvRow('Battery low threshold', valueNode(get(f, 'bb_threshold'), labels)),
          kvRow('DC energy', valueNode(get(f, 'dc_kwh'), labels)),
        ),
        el('h3', { class: 'subhead' }, 'Temperatures'),
        el('div', { class: 'kv' },
          ['temperature_rectifier', 'temperature_battery', 'temperature_ambient'].map((k) => kvRow(labels.fields[k].label, valueNode(get(f, k), labels, { decimals: 1 })))),
      ),
      el('div', {},
        el('h3', { class: 'subhead' }, 'Solar'),
        el('div', { class: 'kv' },
          kvRow('Strings communicating', el('span', { class: 'val-flag' }, el('span', { class: 'num' }, solar.text ?? 'No data'), solar.status !== 'ok' ? statusPill(solar.status, labels, solar.reason) : null)),
          kvRow('Output current', valueNode(get(f, 'rectifier_solar_current'), labels, { decimals: 1 })),
          kvRow('Output power', valueNode(get(f, 'rectifier_solar_power'), labels)),
          kvRow('Input current', valueNode(get(f, 'rectifier_solar_input_current'), labels)),
          kvRow('Input power', valueNode(get(f, 'rectifier_solar_input_power'), labels)),
          kvRow('Used capacity', valueNode(get(f, 'rectifier_solar_used_capacity'), labels, { decimals: 1 })),
        ),
        el('h3', { class: 'subhead' }, 'Distribution unit currents'),
        duBars(du),
      ),
    ),
    el('h3', { class: 'subhead' }, 'Tenant modules'),
    tenantTable(f, labels),
    el('h3', { class: 'subhead' }, 'Battery strings (cell voltage)'),
    batteryStrings(f, labels),
  ));
}
