// Operator view (E15): status sentence and cards come from the data, not fixed text.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanSnapshot } from '../src/data/clean.js';
import { parseAlarms } from '../src/data/alarms.js';
import { calculate } from '../src/data/calculate.js';
import { buildSiteView, clockOf } from '../src/data/siteView.js';
import { groupProblems } from '../src/data/issues.js';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const rules = read('config/rules.json');
const labels = read('config/labels.json');
const viewOf = (raw) => {
  const clean = cleanSnapshot(raw, rules, labels);
  return buildSiteView({ clean, alarms: parseAlarms(clean.alarmsRaw, labels), calc: calculate(clean, labels), labels });
};
const card = (v, id) => [...v.headline, ...v.detail].find((c) => c.id === id);
const sample = viewOf(read('data/snapshot.json'));
const modified = viewOf(read('tests/fixtures/modified-snapshot.json'));

test('status sentence for the sample snapshot', () => {
  assert.equal(sample.status.text, 'Running on solar + battery — mains failed 13h 35m ago (AC Supply Failure).');
  assert.equal(sample.status.action, 'Check mains supply and confirm the power-meter reading.');
  assert.deepEqual(sample.status.details, ['Generator off', '2 active alarms', '10 issues to verify', 'updated 14:22 · 13 min ago']);
});

test('status sentence changes with the data', () => {
  assert.match(modified.status.text, /^Running on generator — mains is down\.$/);
  assert.equal(modified.status.state, 'attention'); // Critical alarm
});

test('cards answer the operator questions from the sample', () => {
  assert.equal(card(sample, 'battery').answer, 'Discharging');
  assert.equal(card(sample, 'fuel').state, 'verify');
  assert.ok(card(sample, 'fuel').rows.some((r) => r.value === '20 — disagrees with 0 L'));
  assert.equal(card(sample, 'mains').answer, 'Down');
  assert.match(card(sample, 'mains').meaning, /agrees with AC Supply Failure/);
  assert.equal(card(sample, 'generator').answer, 'Off');
  assert.match(card(sample, 'dc').meaning, /^3\.5 V above the 46 V low limit$/);
  assert.ok(card(sample, 'dc').rows.some((r) => r.value === '0 A — expected, no AC input'));
  assert.ok(card(sample, 'dc').rows.some((r) => r.value === 'Tenant 5: 22 A · 1.08 kW'));
  assert.equal(card(sample, 'comms').answer, '5 of 7 online');
  assert.equal(card(sample, 'sensors').answer, '2 raised');
});

test('contradictions surface as Verify', () => {
  assert.equal(card(modified, 'generator').state, 'verify'); // source GEN, generator off
  assert.equal(card(modified, 'fuel').state, 'ok');
  assert.equal(card(modified, 'dc').state, 'verify'); // rectifier 0 A while on generator
  assert.equal(card(sample, 'dc').state, 'ok');
  assert.equal(card(modified, 'fuel').answer, '300 / 558 L');
});

test('one offline node counts as one issue', () => {
  const clean = cleanSnapshot(read('data/snapshot.json'), rules, labels);
  const problems = groupProblems(clean.issues, labels);
  assert.equal(problems.filter((p) => /PMM/.test(p.title)).length, 1);
  assert.equal(problems.length, 10);
});

test('clock parsing', () => {
  assert.equal(clockOf('09 December 2026 | 02:22 PM'), '14:22');
  assert.equal(clockOf('09 December 2026 | 12:05 AM'), '00:05');
  assert.equal(clockOf('nonsense'), null);
});
