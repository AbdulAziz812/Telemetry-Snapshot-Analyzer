// Entry point. One-way flow: load → clean → alarms → calculate → render.

import { loadConfig, loadSnapshot } from './data/load.js';
import { cleanSnapshot } from './data/clean.js';
import { parseAlarms } from './data/alarms.js';
import { calculate } from './data/calculate.js';
import { el } from './ui/dom.js';
import { renderSidebar, renderHeader } from './ui/header.js';
import { renderKpis } from './ui/kpiCards.js';
import { renderSiteComm } from './ui/siteComm.js';
import { renderPower } from './ui/power.js';
import { renderDcSolar } from './ui/dcSolar.js';
import { renderFuel } from './ui/fuel.js';
import { renderAlarms } from './ui/alarmsTable.js';

const root = document.getElementById('app');

export function buildModel(raw, config, meta) {
  const clean = cleanSnapshot(raw, config.rules, config.labels);
  const alarms = parseAlarms(clean.alarmsRaw, config.labels);
  const calc = calculate(clean, config.labels);
  return { clean, alarms, calc, labels: config.labels, rules: config.rules, meta };
}

function render(model) {
  root.replaceChildren(
    renderSidebar(),
    el('main', { class: 'main' },
      ...renderHeader(model),
      renderKpis(model),
      el('div', { class: 'grid-2' }, renderSiteComm(model), renderPower(model)),
      el('div', { class: 'grid-2 even' }, renderDcSolar(model), renderFuel(model)),
      renderAlarms(model),
    ),
  );
}

function renderError(message) {
  root.replaceChildren(el('main', { class: 'main', style: { gridColumn: '1 / -1' } },
    el('div', { class: 'card state' },
      el('h2', {}, 'Could not load telemetry'),
      el('p', {}, message),
      el('p', { style: { marginTop: '16px' } }, el('button', { class: 'btn btn-primary', onclick: start }, 'Retry')),
    )));
}

async function start() {
  try {
    const config = await loadConfig();
    const snap = await loadSnapshot();
    render(buildModel(snap.data, config, { source: snap.source, loadedAt: snap.loadedAt }));
  } catch (err) {
    console.error(err);
    renderError(err.message);
  }
}

start();
