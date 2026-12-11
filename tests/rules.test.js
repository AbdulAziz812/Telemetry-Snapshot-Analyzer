// Unit tests for cleaning, rules, alarms and calculations (US-3.11).
// Run: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanSnapshot, get } from '../src/data/clean.js';
import { parseAlarms } from '../src/data/alarms.js';
import { calculate } from '../src/data/calculate.js';
import { validateShape } from '../src/data/validate.js';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const rules = read('config/rules.json');
const labels = read('config/labels.json');
const sample = read('data/snapshot.json');
const clone = () => structuredClone(sample);
const run = (raw) => cleanSnapshot(raw, rules, labels);
const ruleIds = (v) => (v.flags ?? []).map((f) => f.rule);

test('DQ-01 "--" and "N/A" become missing, never 0', () => {
  const c = run(clone());
  assert.equal(get(c.fields, 'tenent_module_dci')[0].status, 'missing');
  assert.equal(get(c.fields, 'tenent_module_dci')[0].value, null);
  assert.equal(get(c.fields, 'bam2_string4')[2].status, 'missing');
});

test('DQ-01 a field absent from the JSON reads as missing', () => {
  const raw = clone(); delete raw.dc_voltage;
  assert.equal(get(run(raw).fields, 'dc_voltage').status, 'missing');
});

test('DQ-02 text numbers are coerced', () => {
  const c = run(clone());
  assert.equal(get(c.fields, 'power_sources_used.BATT').value, 22380);
  assert.equal(get(c.fields, 'rectifier_solar_installed').value, 3);
  assert.equal(get(c.fields, 'last_refill_amount').value, 71.09);
});

test('DQ-03 fuel temperature −33.3 °C is invalid; 25 °C is ok', () => {
  assert.equal(get(run(clone()).fields, 'fuel_temperature').status, 'invalid');
  const raw = clone(); raw.fuel_temperature = 25;
  assert.equal(get(run(raw).fields, 'fuel_temperature').status, 'ok');
});

test('DQ-04 negative tenant kW is invalid', () => {
  const v = get(run(clone()).fields, 'kw_tenent_module_dci')[4];
  assert.equal(v.status, 'invalid');
  assert.equal(v.rule, 'DQ-04');
});

test('DQ-05 DC voltage outside 40–60 V is invalid', () => {
  const raw = clone(); raw.dc_voltage = 12;
  assert.equal(get(run(raw).fields, 'dc_voltage').status, 'invalid');
  assert.equal(get(run(clone()).fields, 'dc_voltage').status, 'ok');
});

test('DQ-06 meter time 1970 is flagged stale', () => {
  const raw = clone(); raw.node_pmm_status = 1; // isolate from DQ-08
  const v = get(run(raw).fields, 'meter_update_time_formated');
  assert.equal(v.status, 'stale');
  assert.ok(ruleIds(get(run(clone()).fields, 'meter_update_time_formated')).includes('DQ-06'));
});

test('DQ-07 update older than the limit is stale', () => {
  const raw = clone(); raw.time_diff = 90;
  assert.equal(get(run(raw).fields, 'update_time').status, 'stale');
  assert.equal(get(run(clone()).fields, 'update_time').status, 'ok');
});

test('DQ-08 BAM offline → battery strings untrusted; PMM offline → mains untrusted', () => {
  const raw = clone(); raw.battery_strings_v.string1 = [12.1, 12.2, 12.0, 12.1]; // avoid DQ-09
  const c = run(raw);
  assert.equal(get(c.fields, 'battery_strings_v').string1[0].status, 'untrusted');
  assert.equal(get(c.fields, 'cp_frequency_pm').status, 'untrusted');
  assert.equal(get(c.fields, 'node_bam_status').status, 'untrusted');
});

test('DQ-08 node online → no untrusted flag', () => {
  const raw = clone(); raw.node_pmm_status = 1;
  assert.notEqual(get(run(raw).fields, 'cp_kwh').status, 'untrusted');
});

test('DQ-09 all battery cells 0 while DC > 40 V is invalid', () => {
  assert.equal(get(run(clone()).fields, 'battery_strings_v').string3[1].status, 'invalid');
});

test('DQ-10 generator ran but fuel reads 0 is suspicious', () => {
  const c = run(clone());
  assert.equal(get(c.fields, 'fuel_stats.volume').status, 'suspicious');
  assert.equal(get(c.fields, 'fuel_consumption_today').rule, 'DQ-10');
  const raw = clone(); raw.power_sources_used.GEN = 0; raw.gen_runtime_today_sec = 0;
  assert.equal(get(run(raw).fields, 'fuel_stats.volume').status, 'ok');
});

test('DQ-11 solar input current without input power is suspicious', () => {
  assert.equal(get(run(clone()).fields, 'rectifier_solar_input_power').status, 'suspicious');
});

test('DQ-12 mains 0 V with frequency reported is flagged', () => {
  const raw = clone(); raw.node_pmm_status = 1;
  assert.equal(get(run(raw).fields, 'cp_frequency_pm').status, 'suspicious');
});

test('DQ-13 rectifier 0 A is only suspicious when the source needs the rectifier', () => {
  assert.equal(get(run(clone()).fields, 'rectifier_current').status, 'ok'); // SOLAR BATTERY
  const raw = clone(); raw.power_source = 'GEN';
  assert.equal(get(run(raw).fields, 'rectifier_current').status, 'suspicious');
});

test('DQ-14 unknown codes are flagged; unknown legend codes only when they ran', () => {
  const c = run(clone());
  assert.equal(get(c.fields, 'power_sources_used.IMPGEN').status, 'ok'); // 0 s: nothing to flag
  assert.equal(get(c.fields, 'power_sources_used.BATT').status, 'ok');
  const raw = clone(); raw.power_sources_used.IMPGEN = 120; raw.smoke = 7;
  const d = run(raw);
  assert.equal(get(d.fields, 'power_sources_used.IMPGEN').status, 'unknown_code');
  assert.equal(get(d.fields, 'smoke').status, 'unknown_code');
});

test('Excluded fields never reach the view, the issue list or the AI', () => {
  const c = run(clone());
  for (const k of ['rectifier_lock_status', 'rectifier_door_status', 'rectifier_vendor', 'cp_power_factor', 'cp_kvarh_pm', 'ats_kwh', 'rectifier_solar_mode', 'rectifier_state', 'panel_port_array']) {
    assert.equal(c.fields[k], undefined, k);
    assert.ok(!c.issues.some((i) => i.path.startsWith(k)), k);
  }
});

test('DQ-15 triggered sensor without a matching alarm is suspicious', () => {
  assert.equal(get(run(clone()).fields, 'e_fence_alarm').status, 'suspicious');
  const raw = clone(); raw.alarms.push({ id: '1', threshold: 'E-Fence Breach' });
  assert.equal(get(run(raw).fields, 'e_fence_alarm').status, 'ok');
});

test('DQ-16 online link with data missing is suspicious', () => {
  assert.equal(get(run(clone()).fields, 'comm_status').status, 'suspicious');
});

test('Security: URLs, IPs and key fields are dropped', () => {
  const raw = clone();
  raw.site_image_url = ['https:', '', 'example.com/x.png'].join('/');
  raw.note = 'gateway at 10.0.0.1';
  raw.lock_key = 'abc';
  const c = run(raw);
  assert.equal(c.fields.site_image_url, undefined);
  assert.equal(c.fields.lock_key, undefined);
  assert.equal(get(c.fields, 'note').status, 'missing');
  assert.equal(c.dropped.length, 3);
});

test('Hidden fields: power_sources is legend only; rectifier_state not shown', () => {
  const c = run(clone());
  assert.equal(c.fields.power_sources, undefined);
  assert.equal(c.fields.rectifier_state, undefined);
  assert.equal(c.legend['SOLAR BATTERY'], 8);
});

test('All-good snapshot produces no invalid values', () => {
  const raw = clone();
  Object.assign(raw, { fuel_temperature: 25, temperature_rectifier: 30, temperature_battery: 28, node_bam_status: 1, node_pmm_status: 1 });
  raw.kw_tenent_module_dci = [0, 0, 0, 0, 1.08, 0];
  raw.battery_strings_v = { string1: [12.4, 12.4, 12.3, 12.4] };
  const c = run(raw);
  assert.equal(c.issues.filter((i) => i.status === 'invalid').length, 0);
});

test('Alarms: rows, durations, severity default, any length', () => {
  const rows = parseAlarms(sample.alarms, labels);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].duration, '13h 35m');
  assert.equal(rows[1].duration, '14h 20m');
  assert.equal(rows[0].start, '09 Dec 2026, 00:40');
  assert.equal(parseAlarms([{ id: 'x', severity: 'Weird', threshold: '<b>Hi</b>' }], labels)[0].severityTone, 'none');
  assert.equal(parseAlarms([{ id: 'x', threshold: '<b>Hi</b>' }], labels)[0].threshold, 'Hi');
  assert.deepEqual(parseAlarms([], labels), []);
});

test('Calculations match the payload', () => {
  const k = calculate(run(clone()), labels).kpis;
  assert.equal(k.genShare.text, '23.09%');
  assert.equal(k.genShare.check.status, 'ok');
  assert.equal(k.battery.text, '6h 13m');
  assert.equal(k.fuel.text, '0%');
  assert.equal(k.fuel.status, 'suspicious');
  assert.equal(k.solar.text, '3 / 3');
  assert.equal(k.powerNow.text, 'Solar + battery');
});

test('Shape validation', () => {
  assert.equal(validateShape(sample, rules).ok, true);
  assert.equal(validateShape({ hello: 1 }, rules).ok, false);
  assert.equal(validateShape([], rules).ok, false);
  assert.equal(validateShape({}, rules).empty, true);
});
