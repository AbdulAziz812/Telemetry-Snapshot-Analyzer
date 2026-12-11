// Overview layout (US-16.2): summary and five cards follow fixed rules from the data.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanSnapshot } from '../src/data/clean.js';
import { parseAlarms } from '../src/data/alarms.js';
import { calculate } from '../src/data/calculate.js';
import { buildSiteView } from '../src/data/siteView.js';
import { buildOverview, longDuration, joinAnd } from '../src/data/overview.js';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const rules = read('config/rules.json');
const labels = read('config/labels.json');
const overviewOf = (raw) => {
  const clean = cleanSnapshot(raw, rules, labels);
  return buildOverview(buildSiteView({ clean, alarms: parseAlarms(clean.alarmsRaw, labels), calc: calculate(clean, labels), labels }), clean, labels);
};
const sample = overviewOf(read('data/snapshot.json'));
const modified = overviewOf(read('tests/fixtures/modified-snapshot.json'));
const card = (o, id) => o.cards.find((c) => c.id === id);

test('summary for the sample snapshot', () => {
  assert.equal(sample.summary.headline, 'Mains power has been down for 13 hours 35 minutes.');
  assert.match(sample.summary.lines[0], /^The grid failed at 00:40\. Solar and the battery are keeping the site running/);
  assert.match(sample.summary.lines[1], /^Two devices are not reporting.*including fuel/);
  assert.deepEqual(sample.summary.steps.map((s) => s.title), ['Check the mains supply', 'Bring the power meter back online', 'Check the fuel tank by hand']);
});

test('exactly five cards, in order', () => {
  assert.deepEqual(sample.cards.map((c) => c.id), ['power', 'solar', 'battery', 'fuel', 'alarms']);
  for (const c of sample.cards) assert.ok(c.chart && c.details.length >= c.rows.length, `${c.id} has a chart and details`);
});

test('summary counts every reading by cleaning result', () => {
  const q = Object.fromEntries(sample.summary.quality.map((x) => [x.key, x.count]));
  assert.deepEqual(q, { ok: 87, check: 10, untr: 30, missing: 9 });
  assert.equal(sample.summary.total, 136);
});

test('cards analyse the sample', () => {
  const power = card(sample, 'power');
  assert.equal(power.tag.text, 'Mains down');
  assert.equal(power.big.value, '77%');
  assert.deepEqual(power.chart.parts.map((p) => [p.label, p.text]), [['Battery', '6h 13m'], ['Generator', '1h 52m'], ['Mains', '0h 00m']]);
  assert.match(card(sample, 'battery').means, /^3\.5 V above the 46 V cut-off, discharging at 2\.1 A/);
  assert.equal(card(sample, 'battery').rows.find((r) => r.label === 'Cell voltages').tag.text, 'Impossible value');
  assert.equal(card(sample, 'solar').big.value, '~84%');
  assert.ok(card(sample, 'solar').rows.some((r) => r.label === 'Tenant power (module)' && r.tag.text === 'Impossible value'));
  assert.equal(card(sample, 'fuel').tag.text, 'Unreliable');
  assert.equal(card(sample, 'fuel').chart.type, 'versus');
  assert.ok(card(sample, 'fuel').rows.some((r) => r.label === 'Total theft' && r.value === '43.01 L'));
  const alarms = card(sample, 'alarms');
  assert.equal(alarms.big.value, '2');
  assert.equal(alarms.chart.caption, '5 of 7 devices online');
  assert.deepEqual(alarms.chart.parts.filter((p) => !p.on).map((p) => p.label), ['Power meter', 'Battery monitor']);
});

test('summary and cards change with the data', () => {
  assert.equal(modified.summary.state, 'attention');
  assert.equal(modified.summary.headline, 'Critical alarm: High Temperature, active for 2 hours.');
  assert.ok(modified.summary.steps.some((s) => s.title === 'Review the critical alarm'));
  assert.match(card(modified, 'power').means, /generator itself reports off/);
  assert.equal(card(modified, 'fuel').tag.text, '54% full');
  assert.equal(card(modified, 'fuel').chart.type, 'gauge');
  assert.equal(card(modified, 'fuel').todo, null);
  assert.equal(card(modified, 'alarms').tag.text, 'Critical alarm');
});

test('details cover the readings behind each card, tagged by cleaning', () => {
  const d = (id, label) => card(sample, id).details.find((r) => r.label === label);
  assert.equal(d('power', 'Mains voltage (3 phases)').tag.text, 'Sensor offline');
  assert.equal(d('solar', 'Solar input power').tag.text, 'Looks wrong');
  assert.equal(d('solar', 'Tenant current (module)').value, '#5: 22.03 A', 'empty "--" slots are left out');
  assert.equal(d('solar', 'Tenant current (module)').tag, null);
  assert.equal(d('battery', 'Battery cells').value, '0 V on all 16');
  assert.equal(d('battery', 'Battery current').value, 'Discharging at 2.11 A');
  assert.equal(d('power', 'Grid unavailable today').value, '8h 05m');
  assert.equal(d('alarms', 'Data link').value, 'Online, but data is missing');
  assert.equal(d('fuel', 'Total theft').value, '43.01 L');
  assert.equal(d('alarms', 'Vibration 2').value, 'Triggered');
  assert.ok(sample.summary.fallback.do_not_trust.some((t) => t.startsWith('Fuel temperature (−33.3 °C)')));
});

test('each card has a plain status word', () => {
  assert.deepEqual(sample.cards.map((c) => c.status.text), ['Problem', 'Good', 'Watch', 'Watch', 'Watch']);
});

test('text helpers', () => {
  assert.equal(longDuration(48900), '13 hours 35 minutes');
  assert.equal(longDuration(3600), '1 hour');
  assert.equal(longDuration(60), '1 minute');
  assert.equal(joinAnd(['a', 'b', 'c']), 'a, b and c');
});

test('alarm details carry all seven parsed fields (US-16.18)', () => {
  const rows = card(sample, 'alarms').details.filter((r) => r.alarm);
  assert.equal(rows.length, 2);
  const ac = rows.find((r) => r.label === 'AC Supply Failure');
  assert.match(ac.value, /^Minor · since .+ · 13h 35m$/);
  assert.match(ac.sub, /^ID \S+ · Type \S+ · Status .+$/);
});

test('power meter clock from 1970 is tagged "Old timestamp" (US-16.19)', () => {
  const row = card(sample, 'power').details.find((r) => r.label === 'Power meter clock');
  assert.equal(row.tag.text, 'Old timestamp');
  assert.match(row.reason, /1970; the clock was never set/);
});
