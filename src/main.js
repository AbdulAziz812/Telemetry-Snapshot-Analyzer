// Entry point. One-way flow: load → validate → clean (+ rules) → alarms → calculate → render.

import { loadConfig, loadSnapshot } from './data/load.js';
import { cleanSnapshot } from './data/clean.js';
import { parseAlarms } from './data/alarms.js';
import { calculate } from './data/calculate.js';
import { validateShape, parseJsonText } from './data/validate.js';
import { el } from './ui/dom.js';
import { renderHeader } from './ui/header.js';
import { renderStatusBanner, renderCard, renderGroup, fold } from './ui/cards.js';
import { buildSiteView } from './data/siteView.js';
import { renderAlarms } from './ui/alarmsTable.js';
import { renderAnalytics } from './ui/analytics.js';
import { renderDataQuality } from './ui/dataQuality.js';
import { openLoadDialog, toast } from './ui/loadDialog.js';
import { renderRawJson } from './ui/rawJson.js';
import { renderBriefLoading, renderBrief, renderBriefError } from './ui/aiBrief.js';
import { buildSummary } from './ai/buildSummary.js';
import { getBrief } from './ai/getBrief.js';
import { checkCoverage } from './ai/coverage.js';

const root = document.getElementById('app');
const state = { config: null, model: null };

export function buildModel(raw, config, meta) {
  const clean = cleanSnapshot(raw, config.rules, config.labels);
  const alarms = parseAlarms(clean.alarmsRaw, config.labels);
  const calc = calculate(clean, config.labels);
  const model = { clean, alarms, calc, labels: config.labels, rules: config.rules, meta };
  model.view = buildSiteView(model);
  return model;
}

const actions = {
  loadNew: () => openLoadDialog({ onSubmit: loadFromText }),
  reset: () => loadSample({ announce: true }),
};

function render(model) {
  const cards = Object.fromEntries([...model.view.headline, ...model.view.detail].map((c) => [c.id, c]));
  root.replaceChildren(
    el('main', { class: 'main' },
      renderHeader(model, model.view, actions),
      renderStatusBanner(model.view),
      renderGroup(1, 'Site and communication', 'Can the site report reliably, and are its sensors clear?',
        el('div', { class: 'group-grid group-grid-2' }, renderCard(cards.comms), renderCard(cards.sensors))),
      renderGroup(2, 'Power source and today’s runtimes', 'What is powering the site, and how long has each source run?',
        el('div', { class: 'group-grid group-grid-4' }, renderCard(cards['power-now']), renderCard(cards.battery), renderCard(cards.generator), renderCard(cards.mains))),
      renderGroup(3, 'DC bus and solar', 'Is the DC system healthy, and is solar contributing?',
        el('div', { class: 'group-grid group-grid-2' }, renderCard(cards.dc), renderCard(cards.solar))),
      renderGroup(4, 'Fuel', 'How much fuel is reported, and can that reading be trusted?',
        el('div', { class: 'group-grid group-grid-1' }, renderCard(cards.fuel))),
      renderGroup(5, 'Active alarms', 'What needs operator attention right now?',
        el('div', { class: 'group-grid group-grid-2' }, renderCard(cards['alarms-card']), renderAlarms(model))),
      fold('brief', 'AI operator brief', 'Generating…', renderBriefLoading()),
      fold('quality', 'Data quality', `${model.view.toVerify} issues to verify · ${model.clean.issues.length} flagged values`, renderDataQuality(model)),
      fold('analytics', 'Data analytics', 'Formulas and cross-checks', renderAnalytics(model)),
      renderRawJson(model),
    ),
  );
  loadBrief(model);
}

/** Fill the brief panel; ignores late answers for a snapshot that was replaced meanwhile. */
async function loadBrief(model, { force = false } = {}) {
  const swap = (node) => { if (state.model === model) document.getElementById('brief')?.replaceWith(node); };
  if (force) swap(renderBriefLoading());
  const summary = buildSummary(model);
  try {
    const result = await getBrief(summary, { force });
    swap(renderBrief(result, checkCoverage(result.brief, summary), () => loadBrief(model, { force: true })));
    const b = result.brief;
    setFoldExtra('brief', `${b.healthy.length} healthy · ${b.needs_attention.length} need attention · ${b.do_not_trust.length} not to trust`);
  } catch (err) {
    swap(renderBriefError(err.message, () => loadBrief(model, { force: true })));
    setFoldExtra('brief', 'Unavailable');
  }
}

function setFoldExtra(id, text) {
  const node = document.querySelector(`#${id}-fold .fold-extra`);
  if (node) node.textContent = text;
}

/** Links to a folded section open it first. */
function openTarget() {
  const target = location.hash && document.querySelector(location.hash);
  const details = target?.closest('details');
  if (details && !details.open) details.open = true;
  target?.scrollIntoView({ block: 'start' });
}
window.addEventListener('hashchange', openTarget);

function renderState(title, message, buttons) {
  root.replaceChildren(
    el('main', { class: 'main' },
      el('div', { class: 'card state' },
        el('h2', {}, title),
        el('p', {}, message),
        el('p', { class: 'head-actions', style: { justifyContent: 'center', marginTop: '16px' } }, buttons),
      )));
}

/** Validate then render; previous data stays if the new file is rejected. */
function show(data, meta) {
  const check = validateShape(data, state.config.rules);
  if (check.empty) {
    state.model = null;
    renderState('No telemetry data received', 'The snapshot is empty. Nothing is shown rather than zeros or old values.', [
      el('button', { class: 'btn btn-primary', onclick: () => loadSample() }, 'Retry'),
      el('button', { class: 'btn', onclick: actions.loadNew }, 'Load new JSON'),
    ]);
    return { ok: true };
  }
  if (!check.ok) return check;
  state.model = buildModel(data, state.config, meta);
  render(state.model);
  return { ok: true };
}

function loadFromText(text, source) {
  const parsed = parseJsonText(text);
  if (!parsed.ok) return parsed;
  const result = show(parsed.data, { source, loadedAt: new Date() });
  if (result.ok) toast(`Loaded ${source}`);
  return result;
}

async function loadSample({ announce = false } = {}) {
  try {
    state.config ??= await loadConfig();
    const snap = await loadSnapshot();
    const result = show(snap.data, { source: snap.source, loadedAt: snap.loadedAt });
    if (!result.ok) throw new Error(result.message);
    if (announce) toast('Reset to sample snapshot');
  } catch (err) {
    console.error(err);
    renderState('Could not load telemetry', err.message, [
      el('button', { class: 'btn btn-primary', onclick: () => loadSample() }, 'Retry'),
      state.config ? el('button', { class: 'btn', onclick: actions.loadNew }, 'Load new JSON') : null,
    ]);
  }
}

loadSample();
