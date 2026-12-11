// Operator cards (US-15.1, US-15.15): status banner, 4 headline cards, 6 detail cards.
// Every card: question title, big answer, one meaning line, a few rows, one state pill.

import { el, tonePill } from './dom.js';
import { OPERATOR_STATE } from '../data/siteView.js';

export function statePill(state) {
  const s = OPERATOR_STATE[state] ?? OPERATOR_STATE.nodata;
  return tonePill(s.tone, s.text, s.icon);
}

export function renderStatusBanner(view) {
  const s = view.status;
  return el('section', { class: `status-banner state-${s.state}`, role: 'status', 'aria-label': 'Site status' },
    el('span', { class: 'status-icon', 'aria-hidden': 'true' }, OPERATOR_STATE[s.state]?.icon ?? '–'),
    el('div', { class: 'triage-grid' },
      el('div', {}, el('span', { class: 'triage-label' }, 'Current power'), el('strong', {}, s.currentPower)),
      el('div', {}, el('span', { class: 'triage-label' }, 'Main problem'), el('strong', {}, s.problem)),
      el('div', { class: 'triage-action' }, el('span', { class: 'triage-label' }, 'Next action'), el('strong', {}, s.action)),
      el('p', { class: 'status-details' }, s.details.join(' · ')),
    ),
  );
}

function rowNode(r) {
  return el('div', { class: 'op-row' },
    el('span', { class: 'op-row-label' }, r.label),
    el('span', { class: `op-row-val${r.state && r.state !== 'ok' ? ` st-${r.state}` : ''}` },
      r.state && r.state !== 'ok' ? el('span', { class: 'op-row-mark', 'aria-hidden': 'true' }, OPERATOR_STATE[r.state].icon) : null,
      r.value),
  );
}

export function renderCard(c, { compact = false } = {}) {
  const body = [
    el('div', { class: 'op-head' },
      el('h3', { class: 'op-title' }, c.title),
      statePill(c.state),
    ),
    el('p', { class: 'op-answer' }, c.answer),
    c.meaning ? el('p', { class: 'op-meaning' }, c.meaning) : null,
    c.nodes ? el('div', { class: 'node-lights', role: 'list', 'aria-label': 'Nodes' }, c.nodes.map((n) =>
      el('span', { class: `node ${!n.known ? 'unknown' : n.online ? 'on' : 'off'}`, role: 'listitem', title: `${n.full}: ${!n.known ? 'no data' : n.online ? 'online' : 'offline'}` },
        el('span', { class: 'dot', 'aria-hidden': 'true' }), n.name))) : null,
    !compact && c.rows.length ? el('details', { class: 'card-details' },
      el('summary', {}, 'Details', el('span', { class: 'detail-count' }, `${c.rows.length} item${c.rows.length === 1 ? '' : 's'}`)),
      el('div', { class: 'op-rows' }, c.rows.map(rowNode)),
    ) : null,
    c.note ? el('p', { class: 'op-note' }, c.note) : null,
  ];
  const attrs = { class: `card op-card state-${c.state}`, id: c.id };
  return c.link ? el('a', { ...attrs, href: c.link, class: `${attrs.class} op-link` }, body) : el('section', attrs, body);
}

export function renderHeadlineCards(view) {
  return el('div', { class: 'op-grid op-grid-4', id: 'overview-cards' }, view.headline.map((c) => renderCard(c)));
}

export function renderDetailCards(view) {
  return el('div', { class: 'op-grid op-grid-3', id: 'site' }, view.detail.map((c) => renderCard(c)));
}

export function renderGroup(number, title, description, content, className = '') {
  return el('section', { class: `telemetry-group ${className}`.trim(), 'aria-labelledby': `group-${number}-title` },
    el('div', { class: 'group-head' },
      el('div', {}, el('p', { class: 'group-kicker' }, `Group ${number}`), el('h2', { id: `group-${number}-title` }, title)),
      el('p', { class: 'group-description' }, description),
    ),
    content,
  );
}

/** Collapsible section wrapper (AI brief, data quality, analytics). */
export function fold(id, title, summaryExtra, content, { open = false } = {}) {
  return el('details', { class: 'card fold', id: `${id}-fold`, open },
    el('summary', {}, el('span', { class: 'fold-title' }, title), el('span', { class: 'fold-extra' }, summaryExtra), el('span', { class: 'chev', 'aria-hidden': 'true' }, '▾')),
    content);
}
