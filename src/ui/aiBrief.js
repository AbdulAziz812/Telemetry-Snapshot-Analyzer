// AI operator brief panel (US-8.4, US-8.5, US-8.7). The rest of the page never waits for it.

import { el, card, tonePill } from './dom.js';

const COLUMNS = [
  { key: 'healthy', title: 'Healthy', tone: 'ok', icon: '✓' },
  { key: 'needs_attention', title: 'Needs attention', tone: 'warn', icon: '!' },
  { key: 'do_not_trust', title: 'Do not trust', tone: 'bad', icon: '⊘' },
];

const SOURCE_TEXT = { live: 'Just generated', cache: 'Cached for this snapshot', saved: 'Saved brief (AI offline)' };

function shell(body, actions) {
  return el('div', { id: 'brief' }, card('AI operator brief', el('span', { class: 'head-actions' }, tonePill('info', 'AI-generated', '✦'), actions), body));
}

export function renderBriefLoading() {
  return shell(el('div', { class: 'brief-grid' }, COLUMNS.map((c) => el('div', { class: 'brief-col' },
    el('div', { class: 'brief-head' }, tonePill(c.tone, c.title, c.icon)),
    el('div', { class: 'skeleton' }), el('div', { class: 'skeleton short' }), el('div', { class: 'skeleton' }),
  ))), el('span', { class: 'sub' }, 'Generating…'));
}

export function renderBriefError(message, onRetry) {
  return shell(el('div', { class: 'state', style: { padding: '28px 12px' } },
    el('h2', {}, 'AI brief unavailable'),
    el('p', {}, message, '. The rest of the dashboard is unaffected.'),
    el('p', { style: { marginTop: '14px' } }, el('button', { class: 'btn btn-primary', onclick: onRetry }, '↻ Retry')),
  ));
}

export function renderBrief(result, coverage, onRegenerate) {
  const when = result.generatedAt ? new Date(result.generatedAt) : null;
  const meta = el('div', { class: 'brief-meta' },
    tonePill(result.source === 'saved' ? 'warn' : 'none', SOURCE_TEXT[result.source] ?? result.source),
    when && !Number.isNaN(when.getTime()) ? el('span', { class: 'sub' }, `Generated ${when.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}`) : null,
    result.liveError ? el('span', { class: 'sub' }, `Live call failed: ${result.liveError}`) : null,
  );

  const cover = el('div', { class: 'brief-cover' },
    el('span', { class: 'sub' }, 'Coverage check'),
    coverage.checks.map((c) => tonePill(c.ok ? 'ok' : 'bad', c.label, c.ok ? '✓' : '✕')),
    coverage.ok ? null : el('span', { class: 'metric-reason' }, 'The brief missed something the data shows. Regenerate or check the prompt.'),
  );

  const grid = el('div', { class: 'brief-grid' }, COLUMNS.map((c) => {
    const items = result.brief[c.key] ?? [];
    return el('div', { class: `brief-col col-${c.tone}` },
      el('div', { class: 'brief-head' }, tonePill(c.tone, c.title, c.icon), el('span', { class: 'sub num' }, String(items.length))),
      items.length ? el('ul', { class: 'brief-list' }, items.map((t) => el('li', {}, t))) : el('p', { class: 'nodata' }, 'Nothing to report'),
    );
  }));

  return shell(el('div', {}, meta, grid, cover),
    el('button', { class: 'btn', onclick: onRegenerate, title: 'Calls the AI again (uses one credit)' }, '↻ Regenerate'));
}
