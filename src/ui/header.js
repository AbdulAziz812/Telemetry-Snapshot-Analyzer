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
      link('#site', '◉', 'Site details'),
      link('#alarms', '⚠', 'Active alarms'),
    ),
    el('div', { class: 'nav-label' }, 'Insights'),
    el('nav', { class: 'nav' },
      link('#brief', '✦', 'AI brief'),
      link('#quality', '✓', 'Data quality'),
      link('#analytics', '◔', 'Analytics'),
    ),
    el('div', { class: 'sidebar-foot' }, el('strong', {}, 'Single snapshot'), 'Values reflect one telemetry snapshot. Trends need a history feed.'),
  );
}

/** Page heading: site identity, two counts, actions (US-5.1, US-15.11). */
export function renderHeader({ clean, alarms, meta }, view, actions = {}) {
  const f = clean.fields;
  const name = get(f, 'site_name').value ?? 'Unknown site';
  const code = get(f, 'site_code').value;
  const title = code ? `${name} — ${code}` : name;
  const parts = [
    get(f, 'site_classification').value,
    get(f, 'site_rectifier_brand').value && `${get(f, 'site_rectifier_brand').value} rectifier`,
    get(f, 'site_battery_brand').value && `${get(f, 'site_battery_brand').value} battery`,
    `Source: ${meta.source}`,
  ].filter(Boolean);
  const n = view.toVerify;

  return el('div', { class: 'page-head', id: 'overview' },
    el('div', {}, el('h1', {}, title), el('p', {}, parts.join(' · '))),
    el('div', { class: 'head-actions' },
      el('a', { href: '#quality', class: 'pill-link' }, tonePill(n ? 'warn' : 'ok', `${n} issue${n === 1 ? '' : 's'} to verify`, n ? '!' : '✓')),
      el('a', { href: '#alarms', class: 'pill-link' }, tonePill(alarms.length ? 'bad' : 'ok', `${alarms.length} active alarm${alarms.length === 1 ? '' : 's'}`, alarms.length ? '⚠' : '✓')),
      actions.reset ? el('button', { class: 'btn', onclick: actions.reset }, '↺ Reset to sample') : null,
      actions.loadNew ? el('button', { class: 'btn btn-primary', onclick: actions.loadNew }, '⬆ Load new JSON') : null,
    ),
  );
}
