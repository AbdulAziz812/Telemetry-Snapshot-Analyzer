// Tests for the AI summary and coverage check (US-8.1, US-8.7). No network.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanSnapshot } from '../src/data/clean.js';
import { parseAlarms } from '../src/data/alarms.js';
import { calculate } from '../src/data/calculate.js';
import { buildSummary } from '../src/ai/buildSummary.js';
import { checkCoverage } from '../src/ai/coverage.js';
import { readBrief } from '../src/ai/readBrief.js';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const rules = read('config/rules.json');
const labels = read('config/labels.json');
const model = (raw) => {
  const clean = cleanSnapshot(raw, rules, labels);
  return { clean, alarms: parseAlarms(clean.alarmsRaw, labels), calc: calculate(clean, labels), labels, rules };
};
const summary = buildSummary(model(read('data/snapshot.json')));

test('summary carries site, source, alarms and untrusted list', () => {
  assert.equal(summary.site, 'Harbor Ridge — HR-104');
  assert.equal(summary.power.currentSource.value, 'Solar + battery');
  assert.deepEqual(summary.alarms.map((a) => a.threshold), ['AC Supply Failure', 'Slave SIM Active']);
  assert.ok(summary.notTrusted.some((n) => /fuel temperature/i.test(n.field) && n.status === 'invalid'));
  assert.ok(summary.notTrusted.some((n) => /meter time/i.test(n.field)));
});

test('summary carries the status sentence, cards and root issues', () => {
  assert.match(summary.siteStatus, /solar \+ battery.*AC Supply Failure/);
  assert.equal(summary.cards.length, 10);
  assert.equal(summary.cards.find((c) => /mains/i.test(c.question)).answer, 'Down');
  assert.ok(summary.issuesToVerify.some((i) => /PMM/.test(i.issue)));
});

test('summary has no excluded fields', () => {
  const text = JSON.stringify(summary);
  for (const k of ['Rectifier lock', 'Rectifier door', 'Power factor', 'reactive energy', 'ATS energy', 'Solar mode']) assert.ok(!text.includes(k), k);
});

test('summary has no sensitive or legend data', () => {
  const text = JSON.stringify(summary);
  assert.ok(!/https?:\/\//.test(text));
  assert.ok(!text.includes('power_sources"'));
  assert.ok(!text.includes('panel_port_array'));
});

test('coverage passes for a brief that mentions what the data requires', () => {
  const brief = {
    healthy: ['DC bus is 49.51 V.'],
    needs_attention: ['AC supply failure alarm (Minor) active for 13h 35m.', 'Slave SIM is active for 14h 20m.', 'Site is running on solar + battery.'],
    do_not_trust: ['Fuel temperature −33.3 °C is impossible.', 'Tenant power −9807 kW is impossible.'],
  };
  assert.equal(checkCoverage(brief, summary).ok, true);
});

test('coverage fails when an alarm or untrusted values are missing', () => {
  const brief = { healthy: [], needs_attention: ['Running on solar and battery.'], do_not_trust: ['Fuel temperature.'] };
  const r = checkCoverage(brief, summary);
  assert.equal(r.ok, false);
  assert.equal(r.checks.filter((c) => !c.ok).length, 3);
});


test('readBrief accepts the n8n reply in both shapes', () => {
  const brief = { healthy: ['a'], needs_attention: ['b'], do_not_trust: [] };
  assert.deepEqual(readBrief({ brief, generatedAt: 't' }), { brief, generatedAt: 't' });
  assert.deepEqual(readBrief([{ output: brief }]), { brief, generatedAt: null });
  assert.equal(readBrief([{ output: { healthy: 'x' } }]), null);
  assert.equal(readBrief(null), null);
});

test('empty AI problem groups are filled from the automatic checks', async () => {
  const { completeBrief } = await import('../src/ai/readBrief.js');
  const ai = { healthy: ['Solar fine'], needs_attention: [], do_not_trust: ['Fuel sensor'] };
  const checks = { healthy: ['x'], needs_attention: ['Generator Running alarm'], do_not_trust: ['y'] };
  const { brief, filled } = completeBrief(ai, checks);
  assert.deepEqual(brief.needs_attention, ['Generator Running alarm']);
  assert.deepEqual(brief.do_not_trust, ['Fuel sensor']);
  assert.deepEqual(brief.healthy, ['Solar fine']);
  assert.deepEqual(filled, ['needs_attention']);
});

test('getBrief retries once when the AI misses known problems and never caches that answer', async () => {
  const { getBrief } = await import('../src/ai/getBrief.js');
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const summary = { alarms: [{ threshold: 'Generator Running' }], power: { currentSource: { value: 'Generator' } }, notTrusted: [{ status: 'invalid' }, { status: 'untrusted' }] };
  const empty = { healthy: ['Generator is running'], needs_attention: [], do_not_trust: [] };
  const good = { healthy: ['Generator is running'], needs_attention: ['Generator Running alarm for 2h'], do_not_trust: ['Fuel sensor', 'Power meter'] };
  const run = async (replies) => {
    let calls = 0;
    globalThis.fetch = async (url) => {
      if (String(url).endsWith('.txt')) return new Response('prompt text');
      if (String(url).endsWith('.json')) return new Response('{}', { status: 404 });
      return new Response(JSON.stringify({ brief: replies[calls++] }), { status: 200 });
    };
    const result = await getBrief(summary, { force: true });
    return { result, calls };
  };
  const first = await run([empty, good]);
  assert.equal(first.calls, 2);
  assert.deepEqual(first.result.brief, good);
  assert.equal(store.size, 1); // the good brief is cached

  store.clear();
  const bad = await run([empty, empty]);
  assert.equal(bad.calls, 2);
  assert.equal(bad.result.coverage.ok, false);
  assert.equal(store.size, 0); // an answer that misses alarms is never cached
});

test('getBrief always asks n8n when forced and falls back to the last good brief when n8n fails (US-16.26)', async () => {
  const { getBrief } = await import('../src/ai/getBrief.js');
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const summary = { alarms: [{ threshold: 'Generator Running' }], power: { currentSource: { value: 'Generator' } }, notTrusted: [{ status: 'invalid' }, { status: 'untrusted' }] };
  const good = { healthy: ['Generator is running'], needs_attention: ['Generator Running alarm for 2h'], do_not_trust: ['Fuel sensor', 'Power meter'] };
  let calls = 0;
  const stub = (status, brief) => {
    globalThis.fetch = async (url) => {
      if (String(url).endsWith('.txt')) return new Response('prompt text');
      if (String(url).endsWith('.json')) return new Response('{}', { status: 404 });
      calls++;
      return new Response(JSON.stringify(brief ? { brief } : { error: 'Bad gateway' }), { status });
    };
  };
  stub(200, good);
  await getBrief(summary, { force: true });
  const again = await getBrief(summary, { force: true });
  assert.equal(calls, 2); // a cached brief does not stop the second call
  assert.equal(again.source, 'live');

  calls = 0;
  stub(502);
  const down = await getBrief(summary, { force: true });
  assert.equal(calls, 2); // one retry on a gateway error
  assert.equal(down.source, 'cache');
  assert.deepEqual(down.brief, good);
});
