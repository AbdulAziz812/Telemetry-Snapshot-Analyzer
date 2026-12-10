// Entry point. One-way flow: load → validate → clean (+ rules) → alarms → calculate → render.

import { loadConfig, loadSnapshot } from './data/load.js';
import { cleanSnapshot } from './data/clean.js';
import { parseAlarms } from './data/alarms.js';
import { calculate } from './data/calculate.js';
import { validateShape, parseJsonText } from './data/validate.js';
import { el } from './ui/dom.js';
import { renderSidebar, renderHeader } from './ui/header.js';
import { renderKpis } from './ui/kpiCards.js';
import { renderSiteComm } from './ui/siteComm.js';
import { renderPower } from './ui/power.js';
import { renderDcSolar } from './ui/dcSolar.js';
import { renderFuel } from './ui/fuel.js';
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
  return { clean, alarms, calc, labels: config.labels, rules: config.rules, meta };
}

const actions = {
  loadNew: () => openLoadDialog({ onSubmit: loadFromText }),
  reset: () => loadSample({ announce: true }),
};

function render(model) {
  root.replaceChildren(
    renderSidebar(),
    el('main', { class: 'main' },
      ...renderHeader(model, actions),
      renderKpis(model),
      renderBriefLoading(),
      el('div', { class: 'grid-2' }, renderSiteComm(model), renderPower(model)),
      el('div', { class: 'grid-2 even' }, renderDcSolar(model), renderFuel(model)),
      renderAlarms(model),
      renderAnalytics(model),
      renderDataQuality(model),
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
  } catch (err) {
    swap(renderBriefError(err.message, () => loadBrief(model, { force: true })));
  }
}

function renderState(title, message, buttons) {
  root.replaceChildren(
    renderSidebar(),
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
