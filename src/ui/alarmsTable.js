// Active alarms group (US-4.1 … US-4.5, US-5.6). Renders any number of rows.

import { el, card, tonePill } from './dom.js';

const dash = (v) => (v == null ? el('span', { class: 'nodata' }, 'No data') : v);

export function renderAlarms({ alarms }) {
  const head = ['ID', 'Type', 'Start', 'Duration', 'Severity', 'Threshold', 'Status'];
  const body = alarms.length
    ? alarms.map((a) => el('tr', {},
        el('td', { class: 'num' }, dash(a.id)),
        el('td', {}, a.type ? el('span', { class: 'badge' }, a.type) : dash(null)),
        el('td', { class: 'num', title: a.startRaw ?? '' }, dash(a.start)),
        el('td', { class: 'num' }, dash(a.duration)),
        el('td', {}, tonePill(a.severityTone, a.severity, a.severityTone === 'bad' ? '✕' : a.severityTone === 'warn' ? '!' : 'i')),
        el('td', {}, dash(a.threshold)),
        el('td', {}, a.status ? tonePill(/attention|open|active/i.test(a.status) ? 'warn' : 'none', a.status) : dash(null)),
      ))
    : [el('tr', {}, el('td', { colspan: head.length, class: 'empty' }, 'No active alarms'))];

  const alerts = alarms.length
    ? el('div', { class: 'alarm-list' }, alarms.map((a) => el('div', { class: 'alarm-item' },
        el('strong', {}, a.threshold ?? 'Unnamed alarm'),
        el('span', {}, `${a.type ?? 'Alarm'} · ${a.duration ?? 'duration unavailable'}`),
      )))
    : el('p', { class: 'empty' }, 'No active alarms');

  return el('div', { id: 'alarms' }, card('Active alarms', `${alarms.length} in this snapshot`,
    alerts,
    el('details', { class: 'alarm-details' },
      el('summary', {}, 'View alarm details'),
      el('div', { class: 'table-wrap' }, el('table', { class: 'tbl' },
        el('thead', {}, el('tr', {}, head.map((h) => el('th', {}, h)))),
        el('tbody', {}, body),
      )),
    ),
  ));
}
