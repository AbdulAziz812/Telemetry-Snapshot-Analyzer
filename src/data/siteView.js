// Operator view (E15): turns the cleaned model into a status sentence and question-style cards.
// Pure: no DOM. Every answer and meaning line is derived from the data, never hardcoded.
//
// Operator states: ok · verify · nodata · attention. Detailed DQ statuses stay in the data-quality list.

import { get } from './clean.js';
import { formatDuration, formatNumber, hmToSeconds } from './format.js';
import { groupProblems } from './issues.js';

export const OPERATOR_STATE = {
  ok: { text: 'OK', tone: 'ok', icon: '✓' },
  verify: { text: 'Verify', tone: 'warn', icon: '!' },
  nodata: { text: 'No data', tone: 'none', icon: '–' },
  attention: { text: 'Attention', tone: 'bad', icon: '⚠' },
};

/** Detailed status → the operator's 3 states. */
export const toOperatorState = (status) => (status === 'ok' ? 'ok' : status === 'missing' ? 'nodata' : 'verify');

const NODES = ['node_gtw_status', 'node_ats_status', 'node_pmm_status', 'node_ful_status', 'node_bim_status', 'node_bam_status', 'snmp_status'];
const SHORT_NODE = { node_gtw_status: 'Gateway', node_ats_status: 'ATS', node_pmm_status: 'PMM', node_ful_status: 'FUL', node_bim_status: 'BIM', node_bam_status: 'BAM', snmp_status: 'SNMP' };
const SENSORS = ['door1_status', 'door_db_status', 'fuel_enclosure', 'e_fence_alarm', 'smoke', 'water', 'atw_vibration_1', 'atw_vibration_2'];
const MAINS_ALARM = /\b(ac|mains|grid|utility)\b.*\b(fail|failure|loss|lost|down|outage)\b/i;

const num = (v) => (v && v.status !== 'missing' && typeof v.value === 'number' ? v.value : null);
const leaves = (node) => (Array.isArray(node) ? node.flatMap(leaves) : node && typeof node === 'object' && !('status' in node) ? Object.values(node).flatMap(leaves) : node ? [node] : []);
const fmt = (n, unit, d = 2) => (n == null ? null : `${formatNumber(n, d)}${unit ? ` ${unit}` : ''}`);
const worst = (...states) => ['attention', 'verify', 'nodata', 'ok'].find((s) => states.includes(s)) ?? 'ok';
const row = (label, value, state) => ({ label, value: value ?? 'No data', state: value == null ? 'nodata' : state ?? null });

/** "09 December 2026 | 02:22 PM" → "14:22". */
export function clockOf(text) {
  const m = /(\d{1,2}):(\d{2})\s*(AM|PM)?/i.exec(String(text ?? ''));
  if (!m) return null;
  let h = Number(m[1]);
  if (m[3]) h = (h % 12) + (m[3].toUpperCase() === 'PM' ? 12 : 0);
  return `${String(h).padStart(2, '0')}:${m[2]}`;
}

/** "0:00" / "8:05" → "0h 00m" / "8h 05m"; anything else unchanged. */
const hm = (v) => (v?.status === 'missing' ? null : formatDuration(hmToSeconds(v?.value)) ?? (v?.value != null ? String(v.value) : null));

export function buildSiteView(model) {
  const { clean, alarms, calc, labels } = model;
  const f = clean.fields;
  const g = (p) => get(f, p);
  const label = (p) => labels.fields[p]?.label ?? p;
  const sourceCode = calc.source.code ?? '';
  const sourceHas = (part) => sourceCode.split(' ').includes(part) || (part === 'MP' && sourceCode === 'MP');

  // ---- shared facts
  const mainsAlarm = alarms.find((a) => MAINS_ALARM.test(a.threshold ?? ''));
  const mainsV = leaves(f.main_voltage_phase).map(num);
  const mainsAllZero = mainsV.length > 0 && mainsV.every((n) => n === 0);
  const mainsDown = mainsAlarm != null || (mainsAllZero && !sourceHas('MP'));
  const genOn = num(g('genset_state')) === 1;
  const nodeOffline = NODES.filter((k) => num(g(k)) === 0);
  const nodeKnown = NODES.filter((k) => num(g(k)) != null);
  const toVerify = groupProblems(clean.issues, labels);
  const updated = clockOf(g('update_time').value);
  const ago = num(g('time_diff'));
  const freshness = [updated, ago != null ? `${ago} min ago` : null].filter(Boolean).join(' · ') || null;

  // ---- headline cards
  const sourceText = calc.source.text ?? 'Unknown source';
  const powerCard = {
    id: 'power-now', icon: '⚡', title: 'Power now',
    answer: calc.source.status === 'missing' ? 'No data' : sourceText,
    meaning: mainsDown ? 'Mains is down' : sourceHas('MP') ? 'On mains power' : null,
    state: calc.source.status === 'missing' ? 'nodata' : ['LOWBATT', 'SITEDOWN'].includes(sourceCode) ? 'attention' : toOperatorState(calc.source.status === 'unknown_code' ? 'unknown_code' : 'ok'),
    rows: [],
  };

  const battI = g('rectifier_battery_i');
  const bi = num(battI);
  const battDir = bi == null ? null : bi < -0.5 ? 'Discharging' : bi > 0.5 ? 'Charging' : 'Idle';
  const cells = leaves(f.battery_strings_v);
  const cellsOk = cells.filter((c) => c.status === 'ok').length;
  const bamOff = num(g('node_bam_status')) === 0;
  const battRuntime = calc.kpis.battery;
  const batteryCard = {
    id: 'battery', icon: '▮', title: 'Battery',
    answer: battDir ?? 'No data',
    meaning: [bi != null ? fmt(bi, 'A', 1) : null, battRuntime.status !== 'missing' ? `${battRuntime.text} on battery today` : null].filter(Boolean).join(' · ') || null,
    state: bi == null ? 'nodata' : toOperatorState(battI.status),
    rows: [
      row('Bank voltage', fmt(num(g('battery_bank_voltage')), 'V'), toOperatorState(g('battery_bank_voltage').status)),
      cells.length ? row('Cell voltages', cellsOk === cells.length ? `${cells.length} cells reporting` : `Not available${bamOff ? ' — battery monitor offline' : ''}`, cellsOk === cells.length ? 'ok' : 'nodata') : null,
    ].filter(Boolean),
  };

  const vol = g('fuel_stats.volume');
  const cap = g('fuel_stats.capacity');
  const rawFuel = num(g('fuel_stats.raw'));
  const fuelKpi = calc.kpis.fuel;
  const volBad = vol.status !== 'ok' && vol.status !== 'missing';
  const fuelCard = {
    id: 'fuel', icon: '⛽', title: 'Fuel level',
    answer: num(vol) != null && num(cap) != null ? `${formatNumber(num(vol), 0)} / ${formatNumber(num(cap), 0)} L` : 'No data',
    meaning: num(vol) == null ? null : volBad ? 'Reading does not add up — check the tank' : `${fuelKpi.text} full`,
    state: num(vol) == null ? 'nodata' : toOperatorState(vol.status),
    rows: [
      rawFuel != null ? row('Sensor raw', num(vol) === 0 && rawFuel > 0 ? `${rawFuel} — disagrees with 0 L` : String(rawFuel), num(vol) === 0 && rawFuel > 0 ? 'verify' : null) : null,
      row('Used today / month', [num(g('fuel_consumption_today')), num(g('fuel_consumption_month'))].every((n) => n != null) ? `${formatNumber(num(g('fuel_consumption_today')))} / ${formatNumber(num(g('fuel_consumption_month')))} L` : null),
      row('Last refill', g('last_refill_time').value != null ? `${g('last_refill_time').value}${num(g('last_refill_amount')) != null ? ` · ${formatNumber(num(g('last_refill_amount')), 0)} L` : ''}` : null),
      row('Last theft', g('last_theft_time').value != null ? `${g('last_theft_time').value}${num(g('last_theft_amount')) != null ? ` · ${formatNumber(num(g('last_theft_amount')), 1)} L` : ''}${num(g('total_theft')) != null ? ` (total ${formatNumber(num(g('total_theft')), 0)} L)` : ''}` : null),
    ].filter(Boolean),
  };

  const severe = alarms.some((a) => a.severityTone === 'bad');
  const alarmCard = {
    id: 'alarms-card', icon: '⚠', title: 'Alarm summary',
    answer: alarms.length ? `${alarms.length} active` : 'None',
    meaning: alarms.length ? alarms.map((a) => a.threshold ?? 'Unnamed alarm').join(' · ') : 'Nothing raised by the site',
    state: alarms.length ? (severe ? 'attention' : 'attention') : 'ok',
    rows: [],
    link: '#alarms',
  };

  // ---- detail cards
  const mainsI = leaves(f.main_current_phase).map(num);
  const pmmOff = num(g('node_pmm_status')) === 0;
  const meterTime = g('meter_update_time_formated');
  const meterStale = (meterTime.flags ?? []).some((x) => x.rule === 'DQ-06') || meterTime.status === 'stale';
  const mpToday = g('mp_runtime_today').status !== 'missing' ? g('mp_runtime_today') : g('power_availability');
  const mpTodaySec = hmToSeconds(mpToday.value);
  const outages = num(g('no_outages'));
  const mainsCard = {
    id: 'mains', icon: '🔌', title: 'Mains',
    answer: mainsDown ? 'Down' : mainsV.some((n) => n > 0) ? 'Available' : 'Unknown',
    meaning: mainsDown
      ? [mainsAlarm ? `Failed ${mainsAlarm.duration ?? ''} ago`.replace(/\s+ago$/, ' ago') : 'No voltage on any phase', mainsAlarm && mainsAllZero ? `agrees with ${mainsAlarm.threshold}` : null].filter(Boolean).join(' — ')
      : null,
    state: mainsDown ? 'attention' : mainsV.some((n) => n > 0) ? 'ok' : 'nodata',
    rows: [
      row('Phase voltage / current', mainsV.length ? `${mainsV.map((n) => (n == null ? '–' : formatNumber(n, 0))).join(' / ')} V · ${mainsI.map((n) => (n == null ? '–' : formatNumber(n, 0))).join(' / ')} A` : null, pmmOff ? 'verify' : null),
      row('Mains today', hm(mpToday) != null ? `${hm(mpToday)}${mpTodaySec === 0 ? ' — mains never came' : ''}` : null),
      row('Without mains', hm(g('power_unavailability')) != null ? `${hm(g('power_unavailability'))}${outages != null ? ` · ${outages} outages` : ''}` : null),
      row('Meter readings', meterStale ? 'Stale — meter clock reads 1970' : pmmOff ? 'Not confirmed — power meter offline' : `${fmt(num(g('cp_kwh')), 'kWh', 0)} · ${fmt(num(g('cp_frequency_pm')), 'Hz', 1)}`, meterStale || pmmOff ? 'verify' : null),
    ],
    note: pmmOff ? 'Power meter (PMM) offline: phase readings are not confirmed.' : null,
  };

  const engine = ['coolant_temp', 'oil_pressure', 'gen_batt_voltage'].map((p) => num(g(p))).concat(leaves(f.gen_voltage_phase).map(num));
  const engineZero = engine.length > 0 && engine.every((n) => n === 0 || n == null);
  const genRan = calc.kpis.genShare;
  const genCard = {
    id: 'generator', icon: '⚙', title: 'Generator',
    answer: g('genset_state').status === 'missing' ? 'No data' : genOn ? 'Running' : 'Off',
    meaning: !genOn && sourceHas('GEN') ? 'Power source says generator, but the generator reports off'
      : !genOn && engineZero ? "Engine readings are 0 because it's off"
      : genOn && engineZero ? 'Running, but engine readings are all 0' : null,
    state: g('genset_state').status === 'missing' ? 'nodata' : (genOn && engineZero) || (!genOn && sourceHas('GEN')) ? 'verify' : 'ok',
    rows: [
      row('Ran today', hm(g('gen_runtime_today'))),
      row('Share of tracked time', genRan.status !== 'missing' ? genRan.text : null),
      row('Coolant · oil · battery', engine.length ? `${formatNumber(num(g('coolant_temp')) ?? 0)} °C · ${formatNumber(num(g('oil_pressure')) ?? 0)} bar · ${formatNumber(num(g('gen_batt_voltage')) ?? 0)} V` : null),
    ],
  };

  const inst = num(g('rectifier_solar_installed'));
  const comm = num(g('rectifier_solar_communicating'));
  const solarP = g('rectifier_solar_power');
  const solarCard = {
    id: 'solar', icon: '☀', title: 'Solar',
    answer: num(solarP) != null ? fmt(num(solarP), 'kW') : 'No data',
    meaning: inst != null && comm != null ? `${comm} of ${inst} strings communicating` : null,
    state: num(solarP) == null ? 'nodata' : worst(toOperatorState(solarP.status), comm != null && inst != null && comm < inst ? 'verify' : 'ok'),
    rows: [
      row('Output current', fmt(num(g('rectifier_solar_current')), 'A', 1)),
      row('Used capacity', fmt(num(g('rectifier_solar_used_capacity')), '%', 1)),
    ],
  };

  const dc = g('dc_voltage');
  const thr = num(g('bb_threshold'));
  const dcv = num(dc);
  const margin = dcv != null && thr != null ? dcv - thr : null;
  const rectI = num(g('rectifier_current'));
  const acIn = sourceHas('MP') || sourceHas('GEN');
  const tenantI = leaves(f.tenent_module_dci);
  const tenantKw = leaves(f.tentnt_kw);
  const tenants = tenantI.map((v, i) => ({ i: i + 1, a: num(v), kw: num(tenantKw[i]) })).filter((t) => t.a != null && t.a !== 0);
  const du = ['du1_total_current', 'du2_total_current', 'du3_total_current'].map((p) => num(g(p)));
  const dcCard = {
    id: 'dc', icon: '▤', title: 'DC bus',
    answer: dcv != null ? fmt(dcv, 'V') : 'No data',
    meaning: margin == null ? null : margin >= 0 ? `${formatNumber(margin, 1)} V above the ${formatNumber(thr)} V low limit` : `${formatNumber(-margin, 1)} V below the ${formatNumber(thr)} V low limit`,
    state: dcv == null ? 'nodata' : margin != null && margin < 0 ? 'attention' : toOperatorState(dc.status),
    rows: [
      row('Load', fmt(num(g('rectifier_load_i')), 'A', 1)),
      row('Rectifier output', rectI == null ? null : rectI === 0 && !acIn ? '0 A — expected, no AC input' : fmt(rectI, 'A', 1), toOperatorState(g('rectifier_current').status) === 'verify' ? 'verify' : null),
      row('Tenant load', tenants.length ? tenants.map((t) => `Tenant ${t.i}: ${formatNumber(t.a, 1)} A${t.kw != null ? ` · ${formatNumber(t.kw, 2)} kW` : ''}`).join('; ') : 'No tenant load reported'),
      row('Distribution units', du.some((n) => n != null) ? `${du.map((n) => (n == null ? '–' : formatNumber(n, 2))).join(' / ')} A${num(g('dc_kwh')) != null ? ` · ${formatNumber(num(g('dc_kwh')), 1)} kWh` : ''}` : null),
    ],
  };

  const commV = g('comm_status');
  const commMeta = labels.commStatus[commV.value] ?? labels.commStatus._default;
  const miss = num(g('data_miss_status'));
  const outage = num(g('site_outage_status'));
  const commCard = {
    id: 'comms', icon: '◉', title: 'Site connection',
    answer: nodeKnown.length ? `${nodeKnown.length - nodeOffline.length} of ${NODES.length} online` : 'No data',
    meaning: nodeOffline.length ? `${nodeOffline.map((k) => SHORT_NODE[k]).join(', ')} offline` : nodeKnown.length ? 'All nodes online' : null,
    state: worst(nodeOffline.length ? 'verify' : 'ok', miss === 1 ? 'verify' : 'ok', commMeta.tone === 'bad' ? 'attention' : 'ok'),
    nodes: NODES.map((k) => ({ name: SHORT_NODE[k], full: label(k), online: num(g(k)) === 1, known: num(g(k)) != null })),
    rows: [
      row('Link', commMeta.text, commMeta.tone === 'ok' ? null : 'verify'),
      row('Gateway data', miss == null ? null : miss === 1 ? 'Some data missing' : 'Complete', miss === 1 ? 'verify' : null),
      row('Site', outage == null ? null : outage === 1 ? 'Down' : 'Not down', outage === 1 ? 'attention' : null),
      row('Last update', freshness, ago != null && ago > 30 ? 'verify' : null),
    ],
  };

  const sensors = SENSORS.filter((p) => f[p] !== undefined).map((p) => ({ p, v: g(p), name: label(p) }));
  const raised = sensors.filter((s) => num(s.v) != null && num(s.v) !== 0);
  const unmatched = raised.filter((s) => s.v.status !== 'ok');
  const clear = sensors.filter((s) => num(s.v) === 0);
  const sensorCard = {
    id: 'sensors', icon: '⛨', title: 'Security sensors',
    answer: !sensors.length ? 'No data' : raised.length ? `${raised.length} raised` : 'All clear',
    meaning: raised.length ? `${raised.map((s) => s.name).join(', ')} read 1${unmatched.length ? ' — meaning undocumented, not in the alarm list' : ''}` : null,
    state: !sensors.length ? 'nodata' : raised.length ? 'verify' : 'ok',
    rows: [
      clear.length ? row('Other sensors', `All clear (${clear.map((s) => s.name.toLowerCase()).join(', ')})`, 'ok') : null,
    ].filter(Boolean),
  };

  // ---- status sentence
  const headlineParts = [`Running on ${sourceText.toLowerCase()}`];
  let headline = `${headlineParts[0]}.`;
  if (mainsAlarm) headline = `${headlineParts[0]} — mains failed ${mainsAlarm.duration ?? ''} ago (${mainsAlarm.threshold}).`.replace(' ago (', ' ago (').replace('failed  ago', 'failed');
  else if (mainsDown) headline = `${headlineParts[0]} — mains is down.`;
  if (calc.source.status === 'missing') headline = 'Power source not reported.';
  const details = [
    g('genset_state').status !== 'missing' ? `Generator ${genOn ? 'running' : 'off'}` : null,
    `${alarms.length} active alarm${alarms.length === 1 ? '' : 's'}`,
    `${toVerify.length} issue${toVerify.length === 1 ? '' : 's'} to verify`,
    freshness ? `updated ${freshness}` : null,
  ].filter(Boolean);
  const headlineState = worst(powerCard.state === 'attention' ? 'attention' : 'ok', severe || sourceCode === 'SITEDOWN' ? 'attention' : 'ok', alarms.length || toVerify.length || mainsDown ? 'verify' : 'ok');

  const action = mainsDown
    ? 'Check mains supply and confirm the power-meter reading.'
    : fuelCard.state === 'verify'
      ? 'Check the fuel tank and fuel-sensor reading.'
      : nodeOffline.length
        ? `Check the offline monitoring node${nodeOffline.length === 1 ? '' : 's'}: ${nodeOffline.map((k) => SHORT_NODE[k]).join(', ')}.`
        : alarms.length
          ? 'Review the active alarms.'
          : 'No immediate action is indicated.';

  // A row marked Verify / Attention raises its card to at least that state.
  for (const c of [powerCard, batteryCard, fuelCard, alarmCard, mainsCard, genCard, solarCard, dcCard, commCard, sensorCard]) {
    c.state = worst(c.state, ...c.rows.map((r) => (r.state === 'verify' || r.state === 'attention' ? r.state : 'ok')));
  }

  const problem = mainsAlarm
    ? `${mainsAlarm.threshold} · ${mainsAlarm.duration ?? 'active'}`
    : mainsDown
      ? 'Mains is down'
      : alarms.length
        ? `${alarms.length} active alarm${alarms.length === 1 ? '' : 's'}`
        : 'No active problem';

  return {
    status: { text: headline, details, state: headlineState, action, currentPower: sourceText, problem },
    toVerify: toVerify.length,
    problems: toVerify,
    headline: [powerCard, batteryCard, fuelCard, alarmCard],
    detail: [mainsCard, genCard, solarCard, dcCard, commCard, sensorCard],
    // Raw facts behind the cards, for the overview layout (src/data/overview.js).
    facts: {
      sourceText: calc.source.status === 'missing' ? null : sourceText,
      sourceCode,
      mainsDown,
      mainsAlarm: mainsAlarm ?? null,
      genKnown: g('genset_state').status !== 'missing',
      genOn,
      genRunToday: hm(g('gen_runtime_today')),
      genRunSec: hmToSeconds(g('gen_runtime_today').value),
      outages,
      battI: bi,
      battDir,
      battRuntime: battRuntime.status !== 'missing' ? battRuntime.text : null,
      bankV: num(g('battery_bank_voltage')),
      cellsReporting: cells.length > 0 && cellsOk === cells.length,
      solarKw: num(solarP),
      solarInstalled: inst,
      solarComm: comm,
      dcV: dcv,
      dcLimit: thr,
      dcMargin: margin,
      fuelVol: num(vol),
      fuelCap: num(cap),
      fuelBad: volBad,
      fuelTemp: g('fuel_temperature'),
      lastRefill: g('last_refill_time').value ?? null,
      nodesTotal: NODES.length,
      nodesKnown: nodeKnown.length,
      nodesOffline: nodeOffline,
      alarms,
      sensorsRaised: raised.map((s) => s.name),
      sensorsKnown: sensors.length,
      updated,
      ago,
    },
  };
}
