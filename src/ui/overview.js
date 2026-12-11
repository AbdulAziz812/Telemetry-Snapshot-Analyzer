// Overview page (US-16.2): header with Import menu, one main summary section, five analytics cards
// (two wide cards, then three). Long lists open in a modal instead of growing the card.

import { get } from '../data/clean.js';
import { el } from './dom.js';
import { icon } from './icons.js';
import { completeBrief } from '../ai/readBrief.js';

/** Header: site name on the left; data freshness and the Import menu on the right. */
export function renderTopBar({ clean }, view, actions) {
  const f = clean.fields;
  const name = get(f, 'site_name').value ?? 'Unknown site';
  const code = get(f, 'site_code').value;
  return el('header', { class: 'ov-head' },
    el('span', { 'aria-hidden': 'true' }),
    el('h1', { class: 'ov-site' }, code ? `${name} — ${code}` : name),
    el('div', { class: 'ov-head-r' }, themeToggle(), importMenu(actions)),
  );
}

/** Light (white + orange) / dark (black + orange). Saved in localStorage; applied early by themeInit.js. */
function themeToggle() {
  const root = document.documentElement;
  const btn = el('button', { class: 'ov-iconbtn', type: 'button' });
  const paint = () => {
    const dark = root.getAttribute('data-theme') === 'dark';
    btn.replaceChildren(icon(dark ? 'sun' : 'moon'));
    btn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    btn.title = dark ? 'Light theme' : 'Dark theme';
  };
  btn.addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.classList.add('theme-anim');
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch { /* storage blocked */ }
    setTimeout(() => root.classList.remove('theme-anim'), 400);
    paint();
  });
  paint();
  return btn;
}

function importMenu(actions) {
  const item = (ico, title, hint, onPick) => el('button', { class: 'ov-mi', role: 'menuitem', type: 'button', onclick: () => { close(); onPick(); } },
    icon(ico), el('span', {}, el('b', {}, title), el('span', {}, hint)));
  const buttons = [
    item('upload', 'Import file', 'Choose a .json file from your computer', actions.importFile),
    item('code', 'Paste JSON', 'Paste a telemetry snapshot', actions.pasteJson),
    actions.hasSaved?.() ? item('close', 'Clear saved snapshot', 'Go back to the Harbor Ridge sample', actions.clearSaved) : null,
  ].filter(Boolean);
  const menu = el('div', { class: 'ov-menu', role: 'menu', id: 'import-menu', 'aria-labelledby': 'import-btn' }, buttons);
  const btn = el('button', { class: 'ov-btn', id: 'import-btn', type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-controls': 'import-menu' },
    icon('upload'), 'Import', icon('chevronDown', 'i chev'));
  const wrap = el('div', { class: 'ov-dd' }, btn, menu);

  function setOpen(open, focusFirst = false) {
    btn.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('open', open);
    if (open) document.addEventListener('click', outside, true);
    else document.removeEventListener('click', outside, true);
    if (open && focusFirst) buttons[0].focus();
  }
  function close() { setOpen(false); }
  function outside(e) { if (!wrap.contains(e.target)) close(); }

  btn.addEventListener('click', () => setOpen(btn.getAttribute('aria-expanded') !== 'true'));
  btn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true, true); } });
  wrap.addEventListener('keydown', (e) => {
    const i = buttons.indexOf(document.activeElement);
    if (e.key === 'Escape') { close(); btn.focus(); }
    if (i < 0) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); buttons[(i + 1) % buttons.length].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); buttons[(i - 1 + buttons.length) % buttons.length].focus(); }
  });
  return wrap;
}

// ---------- modal used by "View all" and "View details"
function openModal(title, subtitle, body) {
  const dialog = el('dialog', { class: 'modal ov-modal', 'aria-labelledby': 'ov-modal-title' },
    el('div', { class: 'ov-modal-h' },
      el('div', {}, el('h2', { id: 'ov-modal-title' }, title), subtitle ? el('p', {}, subtitle) : null),
      el('button', { type: 'button', class: 'ov-x', 'aria-label': 'Close', onclick: () => dialog.close() }, icon('close'))),
    el('div', { class: 'ov-modal-b' }, body));
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}

const tagNode = (tag) => (tag ? el('span', { class: `ov-tag t-${tag.tone}` }, tag.text) : null);

// ---------- main section: headline + three summary cards
const GROUPS = [
  { key: 'needs_attention', title: 'Problems to act on now', tone: 'attn' },
  { key: 'do_not_trust', title: "Readings you can't rely on", tone: 'dnt' },
  { key: 'healthy', title: 'Running normally', tone: 'ok' },
];
const SHOW = 3;

/**
 * Split a "don't trust" point into label, value and reason. Two shapes occur:
 * "Fuel temperature (−33.3 °C): reason" and "PMM (power meter): Offline (reason)".
 */
export function splitPoint(text) {
  const i = text.indexOf(': ');
  if (i < 0) return null;
  const left = text.slice(0, i);
  const right = text.slice(i + 2).trim();
  const l = /^(.+) \(([^()]*)\)$/.exec(left);
  const r = /^([^()]+?)\s*\((.+)\)\.?$/.exec(right);
  if (l && /\d/.test(l[2])) return { label: l[1], value: l[2], reason: right };
  if (r) return { label: left, value: r[1], reason: r[2] };
  if (l) return { label: l[1], value: l[2], reason: right };
  return null;
}

function point(text, key) {
  const p = key === 'do_not_trust' ? splitPoint(text) : null;
  if (!p) return el('li', { class: 'ov-pt' }, el('span', { class: 'ov-bullet', 'aria-hidden': 'true' }), el('span', {}, text));
  return el('li', { class: 'ov-pt ov-pt-f' },
    el('div', { class: 'ov-pt-top' }, el('b', {}, p.label), el('span', { class: 'ov-val' }, p.value)),
    el('span', { class: 'ov-why' }, p.reason));
}

function summaryCard(g, items, loading) {
  const more = items.length > SHOW
    ? el('button', { type: 'button', class: 'ov-link', onclick: () => openModal(g.title, `${items.length} points`,
      el('ul', { class: 'ov-points' }, items.map((t) => point(t, g.key)))) }, `View all ${items.length}`, icon('chevronRight', 'i'))
    : null;
  return el('div', { class: `ov-sum-card s-${g.tone}` },
    el('h3', { class: 'ov-sum-t' }, g.title),
    loading
      ? el('div', { 'aria-busy': 'true' }, el('div', { class: 'ov-skel' }), el('div', { class: 'ov-skel short' }), el('div', { class: 'ov-skel' }))
      : items.length ? el('ul', { class: 'ov-points' }, items.slice(0, SHOW).map((t) => point(t, g.key))) : el('p', { class: 'ov-empty' }, 'Nothing to report.'),
    el('div', { class: 'ov-sum-foot' }, more),
  );
}

/**
 * The one main section. ai: { status: 'loading' } | { status: 'ready', result } | { status: 'error', message }.
 * When the AI is unavailable the rule-based points (same three groups) are shown instead.
 */
export function renderAiSummary(summary, ai) {
  const { brief, filled } = ai.status === 'ready' ? completeBrief(ai.result.brief, summary.fallback) : { brief: summary.fallback, filled: [] };
  return el('section', { class: `ov-main state-${summary.state}`, id: 'ai-summary', 'aria-label': 'Site summary', 'aria-live': 'polite' },
    el('p', { class: 'ov-kicker' }, el('span', { class: 'ov-dot', 'aria-hidden': 'true' }), summary.stateText,
      ai.status === 'error' && !ai.preview ? el('span', { class: 'ov-kicker-note' }, ' · AI summary unavailable, showing automatic checks') : null,
      filled.length ? el('span', { class: 'ov-kicker-note' }, ` · AI left ${filled.map((k) => GROUPS.find((g) => g.key === k).title.toLowerCase()).join(' and ')} empty; automatic checks shown there`) : null),
    el('h2', {}, summary.headline),
    el('div', { class: 'ov-sum-grid' }, GROUPS.map((g) => summaryCard(g, brief?.[g.key] ?? [], ai.status === 'loading'))),
  );
}

// ---------- card charts: bars only, one colour pair
const clamp = (v) => Math.max(0, Math.min(100, v));
const pctText = (v) => (typeof v === 'number' ? `${v}%` : v);

// SVG built with createElementNS (no markup strings).
const NS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs = {}, ...kids) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, String(v));
  for (const k of kids.flat()) if (k) n.append(k);
  return n;
}

/** Donut: share of the day by power source, with the main share in the middle. */
function donutChart(c) {
  const parts = c.parts.filter((p) => p.sec);
  const total = parts.reduce((a, p) => a + p.sec, 0) || 1;
  const r = 42; const C = 2 * Math.PI * r; const gap = parts.length > 1 ? 3 : 0;
  let off = 0;
  const arcs = parts.map((p, i) => {
    const len = Math.max(0, (p.sec / total) * C - gap);
    const a = svg('circle', { cx: 56, cy: 56, r, class: `ov-arc s-${p.tone}`, 'stroke-dasharray': `${len} ${C - len}`, 'stroke-dashoffset': String(-off), style: `--len:${len};--d:${i * 120}ms` });
    off += (p.sec / total) * C;
    return a;
  });
  const top = [...parts].sort((a, b) => b.sec - a.sec)[0];
  return el('figure', { class: 'ov-chart ov-donut' },
    el('div', { class: 'ov-donut-g', role: 'img', 'aria-label': c.parts.map((p) => `${p.label} ${p.text} (${p.pct}%)`).join(', ') },
      svg('svg', { viewBox: '0 0 112 112', width: 112, height: 112 },
        svg('circle', { cx: 56, cy: 56, r, class: 'ov-arc-bg' }),
        svg('g', { transform: 'rotate(-90 56 56)' }, arcs)),
      top ? el('div', { class: 'ov-donut-c' }, el('b', {}, pctText(top.pct)), el('span', {}, top.label)) : null),
    el('ul', { class: 'ov-legend ov-legend-col' }, c.parts.map((p) => el('li', {}, el('i', { class: `c-${p.tone}`, 'aria-hidden': 'true' }),
      el('span', {}, p.label), el('b', {}, pctText(p.pct)), el('small', {}, p.text)))),
  );
}

/** Half-circle gauge with a limit tick (battery voltage, fuel tank). */
function arcGauge(c) {
  const f = clamp(((c.value - c.min) / (c.max - c.min)) * 100) / 100;
  const low = c.limit != null && c.value < c.limit;
  const r = 70; const L = Math.PI * r;
  const at = (t) => { const a = Math.PI * (1 - t); return [90 + r * Math.cos(a), 84 - r * Math.sin(a)]; };
  const d = `M ${at(0).join(' ')} A ${r} ${r} 0 0 1 ${at(1).join(' ')}`;
  let tick = null;
  if (c.limit != null) {
    const t = clamp(((c.limit - c.min) / (c.max - c.min)) * 100) / 100; const a = Math.PI * (1 - t);
    tick = svg('line', { x1: 90 + (r - 12) * Math.cos(a), y1: 84 - (r - 12) * Math.sin(a), x2: 90 + (r + 12) * Math.cos(a), y2: 84 - (r + 12) * Math.sin(a), class: 'ov-tick' });
  }
  return el('figure', { class: 'ov-chart ov-gauge' },
    el('div', { role: 'img', 'aria-label': `${c.label} ${c.value} ${c.unit} on a ${c.min} to ${Math.round(c.max)} ${c.unit} scale${c.limit != null ? `; cut-off ${c.limit} ${c.unit}` : ''}` },
      svg('svg', { viewBox: '0 0 180 96', class: 'ov-gauge-svg' },
        svg('path', { d, class: 'ov-arc-bg' }),
        svg('path', { d, class: `ov-arc ${low ? 's-primary' : 's-secondary'}`, 'stroke-dasharray': `${f * L} ${L}`, style: `--len:${f * L}` }),
        tick)),
    el('div', { class: 'ov-scale' }, el('span', {}, `${c.min} ${c.unit}`),
      c.limit != null ? el('span', { class: 'ov-lim' }, `${c.limit} ${c.unit} cut-off`) : null,
      el('span', {}, `${Math.round(c.max)} ${c.unit}`)),
  );
}

function stackChart(c) {
  return el('figure', { class: 'ov-chart' },
    el('div', { class: 'ov-stack', role: 'img', 'aria-label': c.parts.map((p) => `${p.label} ${p.text} (${p.pct}%)`).join(', ') },
      c.parts.filter((p) => p.sec).map((p) => el('span', { class: `c-${p.tone}`, style: { flexGrow: String(p.sec) }, title: `${p.label}: ${p.text}` }))),
    el('ul', { class: 'ov-legend' }, c.parts.map((p) => el('li', {}, el('i', { class: `c-${p.tone}`, 'aria-hidden': 'true' }),
      el('span', {}, p.label), el('b', {}, pctText(p.pct)), el('small', {}, p.text)))),
  );
}

function gaugeChart(c) {
  const pos = (v) => `${clamp(((v - c.min) / (c.max - c.min)) * 100)}%`;
  const low = c.limit != null && c.value < c.limit;
  return el('figure', { class: 'ov-chart' },
    el('div', { class: `ov-meter${low ? ' low' : ''}`, role: 'img', 'aria-label': `${c.label} ${c.value} ${c.unit} on a ${c.min} to ${Math.round(c.max)} ${c.unit} scale${c.limit != null ? `; cut-off ${c.limit} ${c.unit}` : ''}` },
      el('span', { style: { width: pos(c.value) } }), c.limit != null ? el('i', { style: { left: pos(c.limit) } }) : null),
    el('div', { class: 'ov-scale' }, el('span', {}, `${c.min} ${c.unit}`),
      c.limit != null ? el('span', { class: 'ov-lim' }, `${c.limit} ${c.unit} cut-off`) : null,
      el('span', {}, `${Math.round(c.max)} ${c.unit}`)),
  );
}

function barsChart(c) {
  const max = Math.max(...c.parts.map((p) => p.value)) || 1;
  return el('figure', { class: 'ov-chart' },
    el('div', { class: 'ov-bars' }, c.parts.map((p) => el('div', { class: 'ov-bar' },
      el('span', { class: 'ov-bar-l' }, p.label),
      el('span', { class: 'ov-bar-t' }, el('span', { class: `c-${p.tone}`, style: { width: `${clamp((p.value / max) * 100)}%` } })),
      el('b', {}, p.text)))),
    c.caption ? el('figcaption', {}, c.caption) : null,
  );
}

function versusChart(c) {
  return el('figure', { class: 'ov-chart ov-vs' },
    el('div', {}, el('span', {}, c.left.label), el('b', {}, c.left.value)),
    el('div', { class: 'bad' }, el('span', {}, c.right.label), el('b', {}, c.right.value)),
  );
}

function segmentsChart(c) {
  const off = c.parts.filter((p) => !p.on);
  return el('figure', { class: 'ov-chart' },
    el('div', { class: 'ov-segs', role: 'img', 'aria-label': `${c.caption}${off.length ? `; offline: ${off.map((p) => p.title).join(', ')}` : ''}` },
      c.parts.map((p) => el('span', { class: p.on ? 'on' : 'off', title: `${p.title}: ${p.on ? 'online' : 'offline'}` }))),
    el('p', { class: 'ov-segs-t' }, el('b', {}, c.caption), off.length ? el('span', {}, ` · Offline: ${off.map((p) => p.label).join(', ')}`) : null),
  );
}

const CHARTS = { stack: donutChart, gauge: arcGauge, bar: stackChart, meter: gaugeChart, bars: barsChart, versus: versusChart, segments: segmentsChart };

function rowsNode(rows) {
  return el('dl', { class: 'ov-rows' }, rows.map((r) => el('div', { title: r.reason ?? null },
    el('dt', {}, r.label),
    el('dd', { class: r.tone ? `v-${r.tone}` : null }, el('span', {}, r.value), tagNode(r.tag)))));
}

/** Details: flagged readings first (with why), then the normal readings. */
function openDetails(c) {
  const alarms = c.details.filter((r) => r.alarm);
  const flagged = c.details.filter((r) => !r.alarm && r.tag && r.tag.tone !== 'none');
  const normal = c.details.filter((r) => !r.alarm && !flagged.includes(r));
  const needLook = flagged.length + alarms.filter((r) => r.tag).length;
  openModal(c.label, needLook ? `${needLook} of ${c.details.length} readings need a look.` : `All ${c.details.length} readings look normal.`, [
    alarms.length ? el('section', { class: 'ov-dsec' }, el('h3', {}, 'Active alarms'),
      el('dl', { class: 'ov-rows' }, alarms.map((r) => el('div', { class: 'ov-flag' },
        el('dt', {}, r.label, r.sub ? el('small', {}, r.sub) : null),
        el('dd', {}, el('span', {}, r.value), tagNode(r.tag)))))) : null,
    flagged.length ? el('section', { class: 'ov-dsec' }, el('h3', {}, 'Needs a look'),
      el('dl', { class: 'ov-rows' }, flagged.map((r) => el('div', { class: 'ov-flag' },
        el('dt', {}, r.label, r.reason ? el('small', {}, r.reason) : null),
        el('dd', {}, el('span', {}, r.value), tagNode(r.tag)))))) : null,
    el('section', { class: 'ov-dsec' }, el('h3', {}, 'Readings'), rowsNode(normal)),
  ]);
}

export function renderOverviewCard(c, wide) {
  const visible = c.rows.slice(0, wide ? 5 : 4);
  const lead = [
    el('p', { class: `ov-big${c.big.tone ? ` v-${c.big.tone}` : ''}` }, c.big.value, c.big.unit ? el('small', {}, c.big.unit) : null),
    el('p', { class: 'ov-means' }, c.means),
    el('div', { class: 'ov-chart-slot' }, c.chart ? CHARTS[c.chart.type]?.(c.chart) : null),
  ];
  return el('article', { class: `ov-card${wide ? ' wide' : ''}`, id: c.id, 'aria-labelledby': `${c.id}-label` },
    el('div', { class: 'ov-card-h' }, el('h3', { id: `${c.id}-label`, class: 'ov-card-title' }, c.label),
      c.details?.length ? el('button', { type: 'button', class: 'ov-iconbtn ov-more', 'aria-label': `View details: ${c.label}`, title: 'View details', onclick: () => openDetails(c) }, icon('arrowUpRight')) : null),
    wide
      ? el('div', { class: 'ov-card-cols' }, el('div', { class: 'ov-card-lead' }, lead), rowsNode(visible))
      : [...lead, rowsNode(visible)],
  );
}

/** Two wide cards (most data), then three. */
export function renderCards(cards) {
  return el('div', { class: 'ov-cards' }, cards.map((c, i) => renderOverviewCard(c, i < 2)));
}

// ---------- Empty start: a preview of the dashboard explaining each card, with the import modal on top
const DASH = '—';
const PREVIEW_SUMMARY = {
  needs_attention: ['Active alarms, with severity and how long they have run', 'Mains outages, low battery or a generator that should be running', 'Anything an operator should act on first'],
  do_not_trust: ["Readings from devices that are offline", 'Values the data rules mark as impossible or contradictory', 'Sensors that sent no data'],
  healthy: ['Power sources working as expected', 'Devices reporting on time', 'Readings that passed every data rule'],
};
const PREVIEW_CARDS = [
  { id: 'p-power', label: "Where today's power came from", big: { value: DASH, unit: 'share of the day' },
    means: 'How long the site ran on mains, generator and battery today, and what it runs on right now.',
    chart: { type: 'stack', parts: [{ label: 'Battery', sec: 1, pct: DASH, text: DASH, tone: 'muted' }, { label: 'Generator', sec: 1, pct: DASH, text: DASH, tone: 'muted' }, { label: 'Mains', sec: 1, pct: DASH, text: DASH, tone: 'muted' }] },
    rows: ['Running on now', 'Mains', 'Grid unavailable today', 'Grid outages today', 'Generator'] },
  { id: 'p-solar', label: 'How much load solar covers', big: { value: DASH, unit: 'of load from solar' },
    means: "How much of the site's load solar supplies, and how much the battery has to cover.",
    chart: { type: 'bars', parts: [{ label: 'Site load', value: 1, text: DASH, tone: 'muted' }, { label: 'From solar', value: .6, text: DASH, tone: 'muted' }, { label: 'From battery', value: .4, text: DASH, tone: 'muted' }] },
    rows: ['Solar output', 'Solar strings', 'Solar capacity used', 'Site voltage (DC)', 'Tenant load'] },
  { id: 'p-battery', label: 'Battery health right now', big: { value: DASH, unit: 'V bank voltage' },
    means: 'Battery voltage against its cut-off, and whether it is charging or draining.',
    chart: { type: 'gauge', min: 40, max: 58, value: 49, limit: 46, unit: 'V', label: 'Battery voltage (example scale)' },
    rows: ['Current', 'On battery today', 'Low-voltage cut-off', 'Battery temperature'] },
  { id: 'p-fuel', label: 'Fuel left in the tank', big: { value: DASH, unit: 'litres in the tank' },
    means: 'Tank level and fuel used, checked against how long the generator ran.',
    chart: { type: 'gauge', min: 0, max: 100, value: 55, unit: '%', label: 'Tank level (example scale)' },
    rows: ['Reported level', 'Used today / this month', 'Fuel temperature', 'Last refill'] },
  { id: 'p-alarms', label: 'Alarms and offline devices', big: { value: DASH, unit: 'active alarms' },
    means: 'Active alarms, and which monitoring devices are online or offline.',
    chart: { type: 'segments', caption: 'Devices online', parts: Array.from({ length: 7 }, (_, i) => ({ label: `Device ${i + 1}`, title: `Device ${i + 1}`, on: true })) },
    rows: ['Alarms', 'Data link', 'Security sensors', 'Doors, smoke, water'] },
].map((c) => ({ ...c, rows: c.rows.map((label) => ({ label, value: DASH })), details: [] }));

/** `actions` null = still starting (no modal yet). */
export function renderEmpty(root, actions) {
  document.title = 'Site Telemetry';
  const preview = {
    state: 'none', stateText: 'Waiting for a snapshot', headline: 'Your site summary will appear here.',
    fallback: PREVIEW_SUMMARY, quality: [], total: 0,
  };
  const modal = actions ? el('div', { class: 'st-scrim' },
    el('div', { class: 'sk-prompt', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sk-title' },
      el('span', { class: 'sk-prompt-ic' }, icon('database')),
      el('h2', { id: 'sk-title' }, 'Load a telemetry snapshot'),
      el('p', {}, 'Import a site snapshot (.json). It is cleaned with the data rules, analysed into the cards behind this window, and summarised by the AI agent.'),
      el('div', { class: 'sk-prompt-b' },
        el('button', { type: 'button', class: 'ov-btn sk-btn', onclick: actions.importFile }, icon('upload'), 'Import file'),
        el('button', { type: 'button', class: 'ov-iconbtn sk-btn2', onclick: actions.pasteJson }, icon('code'), 'Paste JSON')))) : null;
  root.replaceChildren(el('main', { class: 'ov-page ov-empty' },
    el('header', { class: 'ov-head' }, el('span', { 'aria-hidden': 'true' }),
      el('h1', { class: 'ov-site' }, 'Site telemetry'),
      el('div', { class: 'ov-head-r' }, themeToggle(), actions ? importMenu(actions) : null)),
    renderAiSummary(preview, { status: 'error', preview: true }),
    renderCards(PREVIEW_CARDS)), modal);
  modal?.querySelector('.sk-btn')?.focus();
}
