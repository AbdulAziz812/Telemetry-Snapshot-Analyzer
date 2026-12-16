// Entry point. One-way flow: load → validate → clean (+ rules) → alarms → calculate → render.

import { inject } from '@vercel/analytics';
import { loadConfig, loadSnapshot } from './data/load.js';
import { cleanSnapshot } from './data/clean.js';
import { parseAlarms } from './data/alarms.js';
import { calculate } from './data/calculate.js';
import { validateShape, parseJsonText } from './data/validate.js';
import { el } from './ui/dom.js';
import { buildSiteView } from './data/siteView.js';
import { buildOverview } from './data/overview.js';
import { renderTopBar, renderAiSummary, renderCards, renderEmpty } from './ui/overview.js';
import { buildSummary } from './ai/buildSummary.js';
import { getBrief } from './ai/getBrief.js';
import { completeBrief } from './ai/readBrief.js';
import { openLoadDialog, pickJsonFile, toast } from './ui/loadDialog.js';
import { runPipeline, countUp } from './ui/pipeline.js';

// Initialize Vercel Web Analytics
inject();

const root = document.getElementById('app');

// The last imported snapshot is kept in this browser so a refresh shows it again.
const LAST_KEY = 'snapshot:last:v1';
const saveLast = (data, source) => {
  try { localStorage.setItem(LAST_KEY, JSON.stringify({ data, source, savedAt: new Date().toISOString() })); }
  catch { toast('Could not keep this snapshot for the next visit (browser storage is full or blocked).'); }
};
const readLast = () => { try { return JSON.parse(localStorage.getItem(LAST_KEY) ?? 'null'); } catch { return null; } };
const clearLast = () => { try { localStorage.removeItem(LAST_KEY); } catch { /* storage blocked */ } };
const state = { config: null, model: null };

export function buildModel(raw, config, meta) {
  const clean = cleanSnapshot(raw, config.rules, config.labels);
  const alarms = parseAlarms(clean.alarmsRaw, config.labels);
  const calc = calculate(clean, config.labels);
  const model = { clean, alarms, calc, labels: config.labels, rules: config.rules, meta };
  model.view = buildSiteView(model);
  model.overview = buildOverview(model.view, clean, config.labels);
  return model;
}

const actions = {
  importFile: () => pickJsonFile({ onSubmit: loadFromText }),
  pasteJson: () => openLoadDialog({ onSubmit: loadFromText, mode: 'paste' }),
  loadNew: () => openLoadDialog({ onSubmit: loadFromText }),
  clearSaved: async () => {
    clearLast();
    state.model = null;
    if (!(await showSample('Saved snapshot cleared · showing the Harbor Ridge — HR-104 sample'))) {
      renderEmpty(root, actions);
      toast('Saved snapshot cleared');
    }
  },
  hasSaved: () => readLast() != null,
};

/** Main summary section + five cards (US-16.2). The cards never wait for the AI.
 *  `ai` is an AI result already in hand; `pending` is a brief still being written. */
function render(model, { ai = null, pending = null } = {}) {
  const page = el('main', { class: 'ov-page' },
    renderTopBar(model, model.view, actions),
    renderAiSummary(model.overview.summary, ai ?? { status: 'loading' }),
    renderCards(model.overview.cards),
  );
  root.replaceChildren(page);
  document.title = `${page.querySelector('.ov-site')?.textContent ?? 'Site'} · Site Telemetry`;
  countUp(page);
  if (!ai) loadAi(model, pending);
}

/** Fill the AI summary; ignores late answers for a snapshot that was replaced meanwhile. */
async function loadAi(model, pending) {
  const swap = (ai) => {
    if (state.model !== model) return;
    document.getElementById('ai-summary')?.replaceWith(renderAiSummary(model.overview.summary, ai));
  };
  try {
    swap({ status: 'ready', result: await (pending ?? getBrief(buildSummary(model))) });
  } catch (err) {
    swap({ status: 'error', message: err.message });
  }
}

/** Imported JSON: show read → clean → analytics → AI agent in an overlay over the current page,
 *  then swap in the whole dashboard at once (AI summary included) and announce what changed. */
async function renderImported(model, { force = true, kicker, note } = {}) {
  // Every import asks the n8n workflow again (force skips the browser cache of earlier answers);
  // start-up loads may reuse this browser's earlier answer for the same snapshot.
  const brief = getBrief(buildSummary(model), { force });
  brief.catch(() => {}); // handled in runPipeline
  const { ai, close } = await runPipeline(model, brief, { kicker });
  if (state.model !== model) { close(); return; }
  render(model, { ai });
  await close();
  announce(model, ai, note);
}

/** Toast + screen-reader message summarising the new dashboard. */
function announce(model, ai, note) {
  const b = ai.status === 'ready' ? completeBrief(ai.result.brief, model.overview.summary.fallback).brief : model.overview.summary.fallback;
  const name = model.view.facts?.siteName ?? document.querySelector('.ov-site')?.textContent ?? 'Site';
  const n = (k) => b?.[k]?.length ?? 0;
  const parts = [`${n('needs_attention')} to act on`, `${n('do_not_trust')} readings you can't rely on`, `${n('healthy')} running normally`];
  toast(`${note ?? `${name} updated`} · ${parts.join(' · ')}${ai.status === 'ready' ? '' : ' (AI unavailable, automatic checks shown)'}`);
}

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
function show(data, meta, { animate = false, ...pipeline } = {}) {
  const check = validateShape(data, state.config.rules);
  if (check.empty) {
    state.model = null;
    renderState('No telemetry data received', 'The snapshot is empty. Nothing is shown rather than zeros or old values.', [
      el('button', { class: 'btn btn-primary', onclick: actions.loadNew }, 'Load another JSON'),
    ]);
    return { ok: true };
  }
  if (!check.ok) return check;
  state.model = buildModel(data, state.config, meta);
  if (animate) renderImported(state.model, pipeline);
  else render(state.model);
  return { ok: true };
}

function loadFromText(text, source) {
  const parsed = parseJsonText(text);
  if (!parsed.ok) return parsed;
  const result = show(parsed.data, { source, loadedAt: new Date() }, { animate: true });
  if (result.ok) saveLast(parsed.data, source);
  return result;
}

/** The bundled Harbor Ridge snapshot (data/snapshot.json), so a first visit shows a real site, not an empty page. */
async function showSample(note = 'Showing the Harbor Ridge — HR-104 sample (use Import to load your own)') {
  try {
    const { data } = await loadSnapshot();
    const result = show(data, { source: 'Harbor Ridge sample', loadedAt: new Date() },
      { animate: true, force: false, kicker: 'Loading the sample snapshot', note });
    return result.ok;
  } catch (err) {
    console.error(err);
    return false;
  }
}

/** Start-up: the last saved snapshot, else the Harbor Ridge sample, else the empty preview asking for a JSON. */
async function start() {
  renderEmpty(root, null); // skeleton while the rules load
  try {
    state.config ??= await loadConfig();
  } catch (err) {
    console.error(err);
    renderState('Could not load the data rules', err.message, [
      el('button', { class: 'btn btn-primary', onclick: () => start() }, 'Retry'),
    ]);
    return;
  }
  const last = readLast();
  if (last?.data) {
    const result = show(last.data, { source: `${last.source} (saved)`, loadedAt: new Date(last.savedAt) },
      { animate: true, force: false, kicker: 'Loading your last snapshot', note: 'Your last snapshot is back' });
    if (result.ok) return;
    clearLast(); // saved copy no longer passes the rules
  }
  if (await showSample()) return;
  renderEmpty(root, actions);
}

start();
