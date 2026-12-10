// Top bar and page heading: site identity and overall state (US-5.1).

import { get } from '../data/clean.js';
import { el, tonePill } from './dom.js';

export function renderSidebar() {
  const link = (href, ico, text, extra = '') => el('a', { href, class: extra }, el('span', { class: 'ico', 'aria-hidden': 'true' }, ico), text);
  return el('aside', { class: 'sidebar' },
    el('div', { class: 'brand' }, el('span', { class: 'brand-mark', 'aria-hidden': 'true' }, '⚡'), 'Site Telemetry'),
    el('div', { class: 'nav-label' }, 'Site view'),
    el('nav', { class: 'nav', 'aria-label': 'Sections' },
      link('#overview', '▦', 'Overview', 'active'),
      link('#site', '◉', 'Site & comms'),
      link('#power', '⚡', 'Power & runtimes'),
      link('#dc', '▤', 'DC bus & solar'),
      link('#fuel', '⛽', 'Fuel'),
      link('#alarms', '⚠', 'Active alarms'),
    ),
    el('div', { class: 'nav-label' }, 'Insights'),
    el('nav', { class: 'nav' },
      link('#analytics', '◔', 'Analytics'),
      link('#quality', '✓', 'Data quality'),
      link('#brief', '✦', 'AI brief', 'soon'),
    ),
    el('div', { class: 'sidebar-foot' }, el('strong', {}, 'Single snapshot'), 'Values reflect one telemetry snapshot. Trends need a history feed.'),
  );
}

export function renderHeader({ clean, alarms, labels, meta }, actions = {}) {
  const f = clean.fields;
  const name = get(f, 'site_name').value ?? 'Unknown site';
  const code = get(f, 'site_code').value;
  const title = code ? `${name} — ${code}` : name;

  const comm = get(f, 'comm_status').value;
  const commMeta = labels.commStatus[comm] ?? labels.commStatus._default;
  const parts = [
    get(f, 'site_classification').value,
    get(f, 'site_rectifier_brand').value && `${get(f, 'site_rectifier_brand').value} rectifier`,
    get(f, 'site_battery_brand').value && `${get(f, 'site_battery_brand').value} battery`,
  ].filter(Boolean);

  const issues = clean.issues.length;
  const topbar = el('header', { class: 'topbar' },
    el('span', { class: 'chip' }, 'Site ', el('strong', {}, title)),
    tonePill(commMeta.tone, `Comms: ${commMeta.text}`, commMeta.tone === 'ok' ? '●' : '!'),
    el('span', { class: 'spacer' }),
    el('span', { class: 'chip' }, 'Source ', el('strong', {}, meta.source)),
    el('span', { class: 'chip' }, 'Loaded ', el('strong', { class: 'num' }, meta.loadedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))),
  );

  const head = el('div', { class: 'page-head', id: 'overview' },
    el('div', {},
      el('h1', {}, title),
      el('p', {}, [...parts, `Updated ${get(f, 'update_time').value ?? '—'}`].join(' · ')),
    ),
    el('div', { class: 'head-actions' },
      el('a', { href: '#quality', class: 'pill-link' }, tonePill(issues ? 'warn' : 'ok', `${issues} flagged value${issues === 1 ? "" : "s"}`, issues ? '!' : '✓')),
      el('a', { href: '#alarms', class: 'pill-link' }, tonePill(alarms.length ? 'bad' : 'ok', `${alarms.length} active alarm${alarms.length === 1 ? '' : 's'}`, alarms.length ? '⚠' : '✓')),
      actions.reset ? el('button', { class: 'btn', onclick: actions.reset }, '↺ Reset to sample') : null,
      actions.loadNew ? el('button', { class: 'btn btn-primary', onclick: actions.loadNew }, '⬆ Load new JSON') : null,
    ),
  );
  return [topbar, head];
}
