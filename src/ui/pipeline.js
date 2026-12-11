// Import animation: shows each processing stage (read → clean with rules → analytics → AI agent)
// with real numbers from the model, then hands over to the dashboard. Text only via el().

import { el } from './dom.js';
import { icon } from './icons.js';
import { get } from '../data/clean.js';

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, reduced() ? 0 : ms));

/**
 * Show the stages in a see-through overlay centred over the current page. `ai` is a promise for the
 * AI result (getBrief aborts after 35 s, so it always settles). Resolves with { ai, close } once the
 * AI is done; call close() after the dashboard underneath has been swapped in.
 */
export async function runPipeline(model, ai, { aiTimeoutMs = 40000, kicker = 'Processing new snapshot' } = {}) {
  const { clean } = model;
  const q = Object.fromEntries(model.overview.summary.quality.map((x) => [x.key, x.count]));
  const total = model.overview.summary.total;
  const flagged = (q.check ?? 0) + (q.untr ?? 0);
  const rulesHit = new Set((clean.issues ?? []).map((v) => v.rule).filter(Boolean)).size;
  const name = get(clean.fields, 'site_name').value ?? 'the site';

  const steps = [
    { title: 'Reading the snapshot', done: `${total} readings found` },
    { title: 'Cleaning with the data rules', done: `16 rules checked, ${rulesHit} triggered · ${flagged} readings flagged, ${q.missing ?? 0} missing` },
    { title: 'Calculating analytics', done: `${model.overview.cards.length} analytics ready: power mix, solar share, battery, fuel, devices` },
    { title: 'AI agent writing the summary', done: 'Summary ready' },
  ];

  const bar = el('span', { class: 'pl-bar-fill' });
  const items = steps.map((s) => el('li', { class: 'pl-step' },
    el('span', { class: 'pl-ic' }, el('span', { class: 'pl-spin' }), icon('checkCircle', 'i pl-ok')),
    el('div', {}, el('b', {}, s.title), el('small', {}, ''))));
  const panel = el('section', { class: 'pl', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Analysing ${name}`, 'aria-live': 'polite' },
    el('div', { class: 'pl-card' },
      el('p', { class: 'pl-kicker' }, kicker),
      el('h2', {}, `Analysing ${name}`),
      el('span', { class: 'pl-bar' }, bar),
      el('ol', { class: 'pl-steps' }, items)));
  document.querySelector('.st-scrim')?.remove(); // the start-up import window
  document.body.append(panel);
  document.body.classList.add('pl-lock');

  const setStep = (i, state, text) => {
    items[i].className = `pl-step ${state}`;
    if (text != null) items[i].querySelector('small').textContent = text;
    bar.style.width = `${Math.round(((i + (state === 'done' ? 1 : 0.5)) / steps.length) * 100)}%`;
  };

  for (let i = 0; i < 3; i++) {
    setStep(i, 'run', 'Working…');
    await wait(650);
    setStep(i, 'done', steps[i].done);
  }

  setStep(3, 'run', 'Reading the cleaned summary…');
  let result = null;
  const timeout = new Promise((r) => setTimeout(() => r('timeout'), aiTimeoutMs));
  const got = await Promise.race([ai.then((v) => ({ v }), (e) => ({ e })), timeout]);
  if (got === 'timeout') { result = { status: 'error', message: 'AI service timed out' }; setStep(3, 'done', 'AI took too long — using the automatic checks'); }
  else if (got.e) { result = { status: 'error', message: got.e.message }; setStep(3, 'done', 'AI unavailable — using the automatic checks'); }
  else {
    result = { status: 'ready', result: got.v };
    const src = got.v.source === 'live' ? 'Summary written by the n8n AI workflow'
      : got.v.source === 'saved' ? `n8n unavailable (${got.v.liveError ?? 'no answer'}) — showing the saved summary` : 'Summary ready';
    setStep(3, 'done', src);
  }

  await wait(450);
  const close = async () => {
    panel.classList.add('pl-out');
    await wait(280);
    panel.remove();
    document.body.classList.remove('pl-lock');
  };
  return { ai: result, close };
}

/** Count big numbers up from 0 (e.g. "77%", "~84%", "49.51"). */
export function countUp(scope) {
  if (reduced()) return;
  scope.querySelectorAll('.ov-big, .ov-donut-c b').forEach((node) => {
    const t = node.firstChild;
    if (!t || t.nodeType !== 3) return;
    const m = /^(~?)(\d[\d,]*\.?\d*)(.*)$/.exec(t.textContent);
    if (!m) return;
    const target = Number(m[2].replace(/,/g, ''));
    const dec = (m[2].split('.')[1] ?? '').length;
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / 900);
      const v = target * (1 - (1 - p) ** 3);
      t.textContent = `${m[1]}${v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec })}${m[3]}`;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
