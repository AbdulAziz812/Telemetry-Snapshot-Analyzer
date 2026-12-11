// Overview layout (US-16.2): one summary and five analytics cards.
// Pure: no DOM. Every number comes from the snapshot (or simple maths on it); every sentence is
// chosen by fixed rules. Each card answers one question with one chart and its key readings.

import { get } from './clean.js';
import { formatDuration, hmToSeconds } from './format.js';

const NODE_NAME = {
  node_pmm_status: ['Power meter (PMM)', 'power meter'],
  node_bam_status: ['Battery monitor (BAM)', 'battery monitor'],
  node_gtw_status: ['Gateway', 'gateway'],
  node_ats_status: ['Transfer switch (ATS)', 'transfer switch'],
  node_ful_status: ['Fuel sensor (FUL)', 'fuel sensor'],
  node_bim_status: ['BIM', 'BIM'],
  snmp_status: ['SNMP', 'SNMP link'],
};
const fullName = (k) => NODE_NAME[k]?.[0] ?? k;

// Plain names for the operator (instead of PMM, BAM, DC bus, raw keys).
const PLAIN = {
  node_pmm_status: 'Power meter', node_bam_status: 'Battery monitor', node_gtw_status: 'Gateway',
  node_ats_status: 'Transfer switch', node_ful_status: 'Fuel sensor', node_bim_status: 'BIM unit', snmp_status: 'Network link',
  dc_voltage: 'Site voltage (DC)', comm_status: 'Data link', data_miss_status: 'Data missing',
  meter_update_time_formated: 'Power meter clock', cp_frequency_pm: 'Mains frequency',
  main_voltage_phase: 'Mains voltage (3 phases)', main_current_phase: 'Mains current (3 phases)',
  rectifier_load_i: 'Site load', rectifier_current: 'Rectifier output', rectifier_battery_i: 'Battery current',
  tentnt_kw: 'Tenant load', kw_tenent_module_dci: 'Tenant power (module)', tenent_module_dci: 'Tenant current (module)',
  rectifier_solar_communicating: 'Solar strings reporting', rectifier_solar_input_power: 'Solar input power',
  bb_threshold: 'Low-voltage cut-off', bam2_tbv: 'Battery monitor 2 voltage', bam2_string4: 'Battery monitor 2, string 4',
};
// Card status in one plain word, from the card's tone.
const STATUS_WORD = { ok: 'Good', warn: 'Watch', untr: 'Watch', bad: 'Problem', none: 'No data' };
const shortName = (k) => NODE_NAME[k]?.[1] ?? k;

/** ['a'] → 'a', ['a','b'] → 'a and b', ['a','b','c'] → 'a, b and c'. */
export const joinAnd = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const fmt = (n, d = 2) => (n == null ? null : n.toLocaleString('en-US', { maximumFractionDigits: d }).replace(/^-/, '−'));
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
const countWord = (n, one, many = `${one}s`) => `${WORDS[n] ?? n} ${n === 1 ? one : many}`;

/** 48900 → "13 hours 35 minutes". */
export function longDuration(sec) {
  if (sec == null || !Number.isFinite(sec) || sec < 0) return null;
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const parts = [h ? plural(h, 'hour') : null, m || !h ? plural(m, 'minute') : null].filter(Boolean);
  return parts.join(' ');
}

/** "2026-12-09 00:40:00+05" → "00:40". */
const timeOf = (raw) => /\d{4}-\d{2}-\d{2}[ T](\d{2}:\d{2})/.exec(String(raw ?? ''))?.[1] ?? null;

/** "Solar + battery" → "solar and the battery". */
function sourcePhrase(text) {
  if (!text) return 'an unknown source';
  return text.split('+').map((s) => s.trim().toLowerCase())
    .map((s) => (['battery', 'generator'].includes(s) ? `the ${s}` : s)).join(' and ');
}
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function buildOverview(view, clean, labels) {
  const x = view.facts;
  const fields = clean?.fields ?? {};
  const g = (p) => get(fields, p);
  const n = (p) => { const v = g(p); return v.status !== 'missing' && typeof v.value === 'number' ? v.value : null; };
  const alarms = x.alarms;
  const offline = x.nodesOffline;
  const pmmOff = offline.includes('node_pmm_status');
  const since = timeOf(x.mainsAlarm?.startRaw);
  const source = sourcePhrase(x.sourceText);
  const sourceMany = source.includes(' and ');
  const dcLow = x.dcMargin != null && x.dcMargin < 0;
  const dcOk = x.dcV != null && !dcLow;
  const genRan = x.genRunSec > 0;
  const genClash = x.genKnown && !x.genOn && /generator/i.test(x.sourceText ?? '');
  const otherAlarms = alarms.filter((a) => a !== x.mainsAlarm);
  const severeAlarm = otherAlarms.some((a) => a.severityTone === 'bad');

  // ---------- summary
  const stateText = { attention: 'Needs attention', verify: 'Check readings', ok: 'All normal', nodata: 'No data' }[view.status.state] ?? 'Check readings';
  let headline;
  const critical = alarms.filter((al) => al.severityTone === 'bad');
  if (x.sourceCode === 'SITEDOWN') headline = 'The site is down.';
  else if (critical.length === 1) headline = `Critical alarm: ${critical[0].threshold ?? 'unnamed'}${critical[0].durationSec != null ? `, active for ${longDuration(critical[0].durationSec)}` : ''}.`;
  else if (critical.length > 1) headline = `${capital(countWord(critical.length, 'critical alarm'))} are active.`;
  else if (x.mainsDown && x.mainsAlarm?.durationSec != null) headline = `Mains power has been down for ${longDuration(x.mainsAlarm.durationSec)}.`;
  else if (x.mainsDown) headline = 'Mains power is down.';
  else if (!x.sourceText) headline = "The site hasn't reported its power source.";
  else if (alarms.length) headline = `${capital(plural(alarms.length, 'active alarm'))} ${alarms.length === 1 ? 'needs' : 'need'} a look.`;
  else if (view.toVerify) headline = `The site is running normally, but ${plural(view.toVerify, 'reading')} ${view.toVerify === 1 ? 'needs' : 'need'} checking.`;
  else headline = 'Everything is running normally.';

  const lines = [];
  if (x.mainsDown) {
    lines.push(`${since ? `The grid failed at ${since}. ` : ''}${capital(source)} ${sourceMany ? 'are' : 'is'} keeping the site running${dcOk ? ', and the DC supply is still healthy' : ''}.`);
  } else if (x.sourceText) {
    lines.push(`The site is running on ${source}${dcOk ? ' and the DC supply is healthy' : ''}.`);
  }
  if (offline.length) {
    lines.push(`${countWord(offline.length, 'device')} ${offline.length === 1 ? 'is' : 'are'} not reporting, so some readings${x.fuelBad ? ' — including fuel —' : ''} can't be trusted right now.`);
  } else if (x.fuelBad) {
    lines.push("The fuel reading can't be trusted right now.");
  }

  const steps = [];
  if (x.mainsDown) steps.push({ title: 'Check the mains supply', hint: 'Confirm the outage with the utility or on site.' });
  if (severeAlarm) steps.push({ title: 'Review the critical alarm', hint: joinAnd(otherAlarms.filter((a) => a.severityTone === 'bad').map((a) => a.threshold ?? 'Unnamed alarm')) });
  if (genClash) steps.push({ title: 'Check whether the generator is running', hint: 'The site says generator, but the generator reports off.' });
  if (pmmOff) steps.push({ title: 'Bring the power meter back online', hint: 'Needed to confirm when mains returns.' });
  const otherOff = offline.filter((k) => k !== 'node_pmm_status');
  if (otherOff.length && steps.length < 3 && !(x.fuelBad && steps.length === 2)) steps.push({ title: `Reconnect the ${joinAnd(otherOff.map(shortName))}`, hint: 'Its readings are hidden until it reports again.' });
  if (x.fuelBad) steps.push({ title: 'Check the fuel tank by hand', hint: 'The fuel sensor reading is not reliable.' });
  if (dcLow) steps.push({ title: 'Check the site voltage', hint: 'DC voltage is below its low limit.' });
  if (otherAlarms.length && !severeAlarm) steps.push({ title: 'Review the active alarms', hint: joinAnd(otherAlarms.map((a) => a.threshold ?? 'Unnamed alarm')) });
  if (x.sensorsRaised.length) steps.push({ title: 'Check the security sensors', hint: `${joinAnd(x.sensorsRaised)} raised.` });
  if (!steps.length) steps.push({ title: 'No action needed', hint: 'Keep monitoring the site.' });

  // ---------- data quality: every reading in the snapshot, by cleaning result
  const leaves = (node) => (Array.isArray(node) ? node.flatMap(leaves)
    : node && typeof node === 'object' && !('status' in node) ? Object.values(node).flatMap(leaves) : node ? [node] : []);
  const all = leaves(fields);
  const bucket = (st) => (st === 'ok' ? 'ok' : st === 'suspicious' ? 'check' : st === 'missing' ? 'missing' : 'untr');
  const quality = { total: all.length, ok: [], check: [], untr: [], missing: [] };
  for (const v of all) quality[bucket(v.status)].push(v.label ?? v.path);

  const summary = {
    state: view.status.state,
    stateText,
    headline,
    lines,
    steps: steps.slice(0, 3),
    quality: ['ok', 'check', 'untr', 'missing'].map((k) => ({
      key: k,
      label: { ok: 'OK', check: 'Looks wrong', untr: "Don't trust", missing: 'Missing' }[k],
      count: quality[k].length,
      names: [...new Set(quality[k])],
    })),
    total: quality.total,
  };

  // A row: label, value text, and a tag taken from the cleaning result of `path`.
  // Tags say why a reading is flagged, in plain words.
  const TAG = { suspicious: { text: 'Looks wrong', tone: 'check' }, untrusted: { text: 'Sensor offline', tone: 'untr' }, invalid: { text: 'Impossible value', tone: 'untr' }, stale: { text: 'Old timestamp', tone: 'check' } };
  const row = (label, value, path, extra = {}) => {
    const st = path ? g(path).status : 'ok';
    if (value == null || st === 'missing') return { label, value: 'No data', tag: { text: 'No data', tone: 'none' }, ...extra };
    return { label, value, tag: TAG[st] ?? null, ...extra };
  };
  const V = (v, d = 2) => (v == null ? null : `${fmt(v, d)} V`);
  const A = (v, d = 2) => (v == null ? null : `${fmt(v, d)} A`);
  const pctOf = (a, b) => (a != null && b ? Math.round((a / b) * 100) : null);

  // ---------- card 1: power today — where did the power come from?
  const used = (k) => n(`power_sources_used.${k}`) ?? 0;
  const mix = [
    { key: 'batt', label: 'Battery', sec: used('BATT') + used('LOWBATT'), tone: 'secondary' },
    { key: 'gen', label: 'Generator', sec: used('GEN') + used('IMPGEN'), tone: 'primary' },
    { key: 'mains', label: 'Mains', sec: used('MP') + used('CPO'), tone: 'muted' },
  ];
  const offlineSec = used('OFFLINE');
  if (offlineSec) mix.push({ key: 'off', label: 'Offline', sec: offlineSec, tone: 'muted' });
  const mixTotal = mix.reduce((t, m) => t + m.sec, 0);
  for (const m of mix) { m.pct = mixTotal ? Math.round((m.sec / mixTotal) * 100) : 0; m.text = formatDuration(m.sec); }
  const top = [...mix].sort((a, b) => b.sec - a.sec)[0];
  const power = {
    id: 'power', icon: 'plug', label: "Where today's power came from", question: 'Where did the power come from today?',
    tag: x.mainsDown ? { text: 'Mains down', tone: 'bad' } : x.sourceText ? { text: 'Mains on', tone: 'ok' } : { text: 'No data', tone: 'none' },
    big: mixTotal ? { value: `${top.pct}%`, unit: `on ${top.label.toLowerCase()}` } : { value: x.sourceText ?? 'No data' },
    means: genClash
      ? `The site reports running on ${source}, but the generator itself reports off — one of these readings is wrong.`
      : mixTotal
        ? `Of ${formatDuration(mixTotal)} recorded today, the site ran ${mix.filter((m) => m.sec).map((m) => `${m.pct}% on ${m.label.toLowerCase()}`).join(' and ')}${used('MP') === 0 ? '; mains supplied nothing' : ''}.`
        : `The site is on ${source}.`,
    chart: mixTotal ? { type: 'stack', caption: 'Time on each source today', parts: mix } : null,
    rows: [
      row('Running on now', x.sourceText, 'power_source'),
      row('Mains', x.mainsDown ? (since ? `Down since ${since}` : 'Down') : 'Available', null, { tone: x.mainsDown ? 'bad' : null }),
      row('Grid unavailable today', formatDuration(hmToSeconds(g('power_unavailability').value)) ?? g('power_unavailability').value, 'power_unavailability'),
      row('Grid outages today', x.outages != null ? String(x.outages) : null, 'no_outages'),
      row('Generator', x.genKnown ? `${x.genOn ? 'Running' : 'Off'}${x.genRunToday ? ` · ran ${x.genRunToday}` : ''}${n('gen_runtime_today_per') != null ? ` (${fmt(n('gen_runtime_today_per'), 0)}% of day)` : ''}` : null, 'genset_state'),
      row('Power meter', pmmOff ? 'Offline' : 'Reporting', null, { tag: pmmOff ? TAG.untrusted : null }),
    ],
    todo: genClash ? 'Check whether the generator is running.' : x.mainsDown ? 'Confirm the outage with the utility.' : null,
  };

  // ---------- card 2: battery — is it safe right now?
  const dir = x.battDir;
  const bankV = x.bankV ?? x.dcV;
  const thr = x.dcLimit;
  const headroom = bankV != null && thr != null ? bankV - thr : null;
  const low = headroom != null && headroom < 0;
  const cellCount = leaves(g('battery_strings_v')).length;
  const battery = {
    id: 'battery', icon: 'battery', label: 'Battery health right now', question: 'Is the battery safe right now?',
    tag: bankV == null ? { text: 'No data', tone: 'none' } : low ? { text: 'Below cut-off', tone: 'bad' } : dir === 'Discharging' ? { text: 'Discharging', tone: 'warn' } : { text: dir ?? 'OK', tone: 'ok' },
    big: bankV == null ? { value: 'No data' } : { value: fmt(bankV), unit: 'V bank voltage', tone: low ? 'bad' : null },
    means: bankV == null ? 'The battery voltage is not being reported.'
      : `${low ? `${fmt(-headroom, 1)} V below` : `${fmt(headroom, 1)} V above`} the ${fmt(thr, 0)} V cut-off${dir === 'Discharging' ? `, discharging at ${fmt(Math.abs(x.battI), 1)} A` : dir === 'Charging' ? `, charging at ${fmt(x.battI, 1)} A` : ''}.${low ? ' Equipment may shut down.' : dir === 'Discharging' && x.mainsDown ? ' Expected while mains is down.' : ''}`,
    chart: bankV != null && thr != null ? { type: 'gauge', min: thr - 6, max: thr + 12, value: bankV, limit: thr, unit: 'V', label: 'Battery bank voltage' } : null,
    rows: [
      row('Current', x.battI != null ? (dir === 'Idle' ? 'Idle' : `${dir} at ${fmt(Math.abs(x.battI))} A`) : null, 'rectifier_battery_i'),
      row('On battery today', x.battRuntime, 'batt_runtime_today'),
      row('Low-voltage cut-off', thr != null ? `${fmt(thr, 0)} V` : null, 'bb_threshold'),
      row('Battery temperature', n('temperature_battery') != null ? `${fmt(n('temperature_battery'), 1)} °C` : null, 'temperature_battery'),
      row('Cell voltages', cellCount ? (x.cellsReporting ? `${cellCount} cells reporting` : `${cellCount} cells read 0 V`) : null, 'battery_strings_v.string1.0'),
    ],
    todo: low ? 'Check the rectifier and battery bank.' : x.cellsReporting ? null : 'Restore the battery monitor (BAM).',
  };

  // ---------- card 3: solar & load — how much of the load does solar cover?
  const solarI = n('rectifier_solar_current');
  const loadI = n('rectifier_load_i');
  const cover = solarI != null && loadI ? Math.min(100, Math.round((solarI / loadI) * 100)) : null;
  const solarOk = x.solarComm == null || x.solarInstalled == null || x.solarComm >= x.solarInstalled;
  const dcLowNow = x.dcMargin != null && x.dcMargin < 0;
  const tenantKw = leaves(g('tentnt_kw')).map((v) => (typeof v.value === 'number' ? v.value : 0)).reduce((a, b) => a + b, 0);
  const tenantBad = leaves(g('kw_tenent_module_dci')).find((v) => v.status !== 'ok' && v.status !== 'missing');
  const solar = {
    id: 'solar', icon: 'sun', label: 'How much load solar covers', question: "How much of the site's load does solar cover?",
    tag: x.solarKw == null ? { text: 'No data', tone: 'none' } : dcLowNow ? { text: 'DC low', tone: 'bad' } : solarOk ? { text: 'Healthy', tone: 'ok' } : { text: 'Check strings', tone: 'warn' },
    big: cover != null ? { value: `~${cover}%`, unit: 'of load from solar' } : x.solarKw != null ? { value: fmt(x.solarKw), unit: 'kW solar' } : { value: 'No data' },
    means: cover != null
      ? `Solar gives ${fmt(solarI, 1)} A of the site's ${fmt(loadI, 1)} A load${cover < 100 && dir === 'Discharging' ? '; the battery covers the rest' : ''}. Site voltage is ${x.dcV != null ? `${fmt(x.dcV)} V` : 'not reported'}.`
      : 'Solar or load current is not reported.',
    chart: solarI != null && loadI != null ? {
      type: 'bars', caption: 'Estimate: solar current ÷ load current',
      parts: [
        { label: 'Site load', value: loadI, text: A(loadI, 1), tone: 'secondary' },
        { label: 'From solar', value: solarI, text: A(solarI, 1), tone: 'primary' },
        x.battI != null && x.battI < 0 ? { label: 'From battery', value: -x.battI, text: A(-x.battI, 1), tone: 'muted' } : null,
      ].filter(Boolean),
    } : null,
    rows: [
      row('Solar output', x.solarKw != null ? `${fmt(x.solarKw)} kW` : null, 'rectifier_solar_power'),
      row('Solar strings', x.solarInstalled != null && x.solarComm != null ? `${x.solarComm} of ${x.solarInstalled} reporting` : null, 'rectifier_solar_communicating', { tone: solarOk ? null : 'warn' }),
      row('Solar capacity used', n('rectifier_solar_used_capacity') != null ? `${fmt(n('rectifier_solar_used_capacity'), 1)}%` : null, 'rectifier_solar_used_capacity'),
      row('Site voltage (DC)', V(x.dcV), 'dc_voltage', { tone: dcLowNow ? 'bad' : null }),
      row('Tenant load', `${fmt(tenantKw)} kW`, 'tentnt_kw.4'),
      tenantBad ? row('Tenant power (module)', `${fmt(tenantBad.value)} kW`, null, { tag: TAG.invalid }) : null,
      row('DC energy', n('dc_kwh') != null ? `${fmt(n('dc_kwh'))} kWh` : null, 'dc_kwh'),
    ].filter(Boolean),
    todo: dcLowNow ? 'Check the rectifier and battery bank.' : solarOk ? null : 'Check the solar strings that are not reporting.',
  };

  // ---------- card 4: fuel — is the fuel reading believable?
  const temp = x.fuelTemp;
  const pct = pctOf(x.fuelVol, x.fuelCap);
  const usedToday = n('fuel_consumption_today');
  const refillAmt = n('last_refill_amount');
  const refillPct = n('last_refill_percentage');
  const fuel = {
    id: 'fuel', icon: 'fuel', label: 'Fuel left in the tank', question: 'Is the fuel reading believable?',
    tag: x.fuelVol == null ? { text: 'No data', tone: 'none' } : x.fuelBad ? { text: 'Unreliable', tone: 'untr' } : { text: `${pct}% full`, tone: 'ok' },
    big: x.fuelVol == null ? { value: 'No data' } : x.fuelBad ? { value: 'Unknown', unit: 'no trusted level', tone: 'untr' } : { value: fmt(x.fuelVol, 0), unit: `of ${fmt(x.fuelCap, 0)} L` },
    means: x.fuelVol == null ? 'The fuel level is not being reported.'
      : x.fuelBad
        ? (x.fuelVol === 0 && genRan ? `The generator ran ${x.genRunToday} today, but the sensor shows an empty tank and no fuel used. Both can't be true, so the level is not trusted.` : "The fuel sensor reading doesn't add up, so it isn't shown as a level.")
        : `The tank is ${pct}% full.`,
    chart: genRan && x.fuelBad ? {
      type: 'versus',
      left: { label: 'Generator ran today', value: x.genRunToday },
      right: { label: 'Fuel used today (reported)', value: usedToday != null ? `${fmt(usedToday, 1)} L` : 'No data' },
      note: "These don't match",
    } : x.fuelVol != null && x.fuelCap && !x.fuelBad ? { type: 'gauge', min: 0, max: x.fuelCap, value: x.fuelVol, unit: 'L', label: 'Tank level' } : null,
    rows: [
      row('Reported level', x.fuelVol != null ? `${fmt(x.fuelVol, 0)} of ${fmt(x.fuelCap, 0)} L` : null, 'fuel_stats.volume'),
      row('Used today / this month', usedToday != null ? `${fmt(usedToday, 1)} L / ${fmt(n('fuel_consumption_month') ?? 0, 1)} L` : null, 'fuel_consumption_today'),
      row('Fuel temperature', temp?.value != null ? `${fmt(temp.value, 1)} °C` : null, 'fuel_temperature'),
      row('Last refill', x.lastRefill ? `${x.lastRefill}${refillAmt != null ? ` · ${fmt(refillAmt)} L` : ''}${refillPct != null ? ` (${refillPct}%)` : ''}` : null, 'last_refill_time'),
      row('Last theft', g('last_theft_time').value ? `${g('last_theft_time').value}${n('last_theft_amount') != null ? ` · ${fmt(n('last_theft_amount'))} L` : ''}` : null, 'last_theft_time', { tone: 'warn' }),
      row('Total theft', n('total_theft') != null ? `${fmt(n('total_theft'))} L` : null, 'total_theft'),
    ],
    todo: x.fuelBad ? 'Check the tank level by hand.' : null,
  };

  // ---------- card 5: alarms & devices — what is alarming, and what can't we see?
  const online = x.nodesKnown - offline.length;
  const NODE_KEYS = ['node_gtw_status', 'node_ats_status', 'node_pmm_status', 'node_ful_status', 'node_bim_status', 'node_bam_status', 'snmp_status'];
  const SHORT = PLAIN;
  const linkOk = g('comm_status').status === 'ok';
  const quiet = ['door1_status', 'door_db_status', 'fuel_enclosure', 'smoke', 'water', 'atw_vibration_1', 'atw_vibration_2', 'e_fence_alarm']
    .filter((p) => n(p) === 0).length;
  const alarmsCard = {
    id: 'alarms', icon: 'bell', label: 'Alarms and offline devices', question: "What is alarming, and what can't we see?",
    tag: alarms.some((a) => a.severityTone === 'bad') ? { text: 'Critical alarm', tone: 'bad' } : alarms.length ? { text: plural(alarms.length, 'alarm'), tone: 'warn' } : { text: 'No alarms', tone: 'ok' },
    big: { value: String(alarms.length), unit: `active alarm${alarms.length === 1 ? '' : 's'}` },
    means: [
      critical.length ? `${joinAnd(critical.map((a) => a.threshold ?? 'Unnamed alarm'))} ${critical.length === 1 ? 'is' : 'are'} critical.` : x.mainsAlarm ? `${x.mainsAlarm.threshold} has been active for ${x.mainsAlarm.duration ?? 'a while'}.` : alarms.length ? `${joinAnd(alarms.map((a) => a.threshold ?? 'Unnamed alarm'))} active.` : 'No alarms are active.',
      offline.length ? `${countWord(offline.length, 'device')} offline, so ${offline.length === 1 ? 'its' : 'their'} readings can't be used.` : 'All monitoring devices are reporting.',
    ].join(' '),
    chart: x.nodesKnown ? {
      type: 'segments', caption: `${online} of ${x.nodesTotal} devices online`,
      parts: NODE_KEYS.filter((k) => n(k) != null).map((k) => ({ label: SHORT[k], title: fullName(k), on: n(k) !== 0 })),
    } : null,
    rows: [
      ...alarms.map((a) => ({ label: a.threshold ?? 'Unnamed alarm', value: `${a.severity ?? 'Alarm'} · ${a.duration ?? 'active'}`, tone: a.severityTone === 'bad' ? 'bad' : 'warn', tag: null })),
      row('Data link', linkOk ? 'Online' : /ONLINE/i.test(g('comm_status').value ?? '') ? 'Online, but data is missing' : (g('comm_status').value ?? null), 'comm_status'),
      { label: 'Security sensors', value: !x.sensorsKnown ? 'No data' : x.sensorsRaised.length ? `${joinAnd(x.sensorsRaised)} raised` : 'All clear', tone: x.sensorsRaised.length ? 'warn' : null, tag: x.sensorsRaised.length ? { text: 'Check on site', tone: 'check' } : null },
      { label: 'Doors, smoke, water', value: quiet ? 'All clear' : 'No data', tone: null, tag: null },
    ],
    todo: pmmOff ? 'Restore the power meter connection.' : offline.length ? `Restore the ${shortName(offline[0])} connection.` : null,
  };

  // ---------- "View details": the readings behind each card, in plain words, tagged by cleaning
  const STATUS_TAG = { suspicious: TAG.suspicious, untrusted: TAG.untrusted, invalid: TAG.invalid, missing: { text: 'No data', tone: 'none' } };
  const RANK = { ok: 0, missing: 1, suspicious: 2, untrusted: 3, invalid: 4 };
  const show = (v) => {
    const spec = labels?.fields?.[String(v.path).replace(/\[\d+\]/g, '')];
    const kind = spec?.binary;
    if (kind && labels.binary?.[kind] && v.value != null) return labels.binary[kind][String(v.value)] ?? String(v.value);
    if (typeof v.value === 'string' && /^\d+:\d{2}$/.test(v.value)) return formatDuration(hmToSeconds(v.value));
    return typeof v.value === 'number' ? fmt(v.value) : v.value == null ? '—' : String(v.value);
  };
  const field = (path, label, override) => {
    const vs = leaves(g(path));
    if (!vs.length) return null;
    const worstV = vs.reduce((a, b) => ((RANK[b.status] ?? 0) > (RANK[a.status] ?? 0) ? b : a));
    const unit = vs[0].unit && !labels?.fields?.[path]?.binary ? ` ${vs[0].unit}` : '';
    const present = vs.filter((v) => v.status !== 'missing' && v.value != null);
    let value;
    if (!present.length) value = 'No data';
    else if (vs.length === 1) value = `${show(present[0])}${unit}`;
    else if (present.length < vs.length) value = `${present.map((v) => `#${vs.indexOf(v) + 1}: ${show(v)}`).join(', ')}${unit}`; // only slots that report
    else if (present.every((v) => show(v) === show(present[0]))) value = `${show(present[0])}${unit} on all ${present.length}`;
    else if (present.length >= 3 && present.filter((v) => v.value !== 0).length === 1) {
      const one = present.find((v) => v.value !== 0); // e.g. tenant modules: only one is in use
      value = `#${vs.indexOf(one) + 1}: ${show(one)}${unit} (others 0)`;
    }
    else value = `${present.map(show).join(' / ')}${unit}`;
    // A list with some empty slots is still usable: tag it by its worst reported value, not by the gaps.
    const tagFrom = present.length && present.length < vs.length
      ? present.reduce((a, b) => ((RANK[b.status] ?? 0) > (RANK[a.status] ?? 0) ? b : a)) : worstV;
    // A clock that was never set (DQ-06) is named as an old timestamp, even when an offline node also flags it.
    const stale = tagFrom.flags?.find((f) => f.status === 'stale');
    if (stale && tagFrom.status !== 'missing') {
      const also = tagFrom.status !== 'stale' && tagFrom.reason ? `. ${tagFrom.reason}` : '';
      return { label: label ?? PLAIN[path] ?? vs[0].label ?? path, value: override ?? value, tag: TAG.stale, reason: `${stale.reason}${also}` };
    }
    return { label: label ?? PLAIN[path] ?? vs[0].label ?? path, value: override ?? value, tag: STATUS_TAG[tagFrom.status] ?? null, reason: tagFrom.reason ?? null };
  };
  const fieldsOf = (paths) => paths.map((p) => (Array.isArray(p) ? field(...p) : field(p))).filter(Boolean);

  power.details = fieldsOf([
    ['power_source', 'Running on now', x.sourceText], 'power_unavailability', 'no_outages', ['mp_runtime_today', 'Mains supply today'], 'genset_state', 'gen_runtime_today', 'gen_runtime_today_per',
    'meter_update_time_formated', 'node_pmm_status', 'main_voltage_phase', 'main_current_phase', 'cp_frequency_pm', 'node_ats_status',
  ]);
  battery.details = fieldsOf([
    'battery_bank_voltage', 'bb_threshold', ['rectifier_battery_i', 'Battery current', x.battI != null ? `${dir ?? 'Idle'} at ${fmt(Math.abs(x.battI))} A` : null], ['batt_runtime_today', 'On battery today'], 'temperature_battery', 'node_bam_status',
    ['battery_strings_v', 'Battery cells'],
    'bam2_tbv', 'bam2_string4',
  ]);
  solar.details = fieldsOf([
    'rectifier_solar_power', 'rectifier_solar_current', 'rectifier_solar_input_current', 'rectifier_solar_input_power', 'rectifier_solar_used_capacity',
    'rectifier_solar_communicating', 'dc_voltage', 'rectifier_load_i', 'rectifier_current', 'tentnt_kw', 'kw_tenent_module_dci', 'tenent_module_dci',
    'dc_kwh', 'temperature_rectifier',
  ]);
  fuel.details = fieldsOf([
    'fuel_stats.volume', 'fuel_stats.capacity', 'fuel_consumption_today', 'fuel_consumption_month', 'fuel_temperature', 'node_ful_status',
    ['last_refill_time', 'Last refill date'], 'last_refill_amount', ['last_theft_time', 'Last theft date'], 'last_theft_amount', 'total_theft',
  ]);
  alarmsCard.details = [
    // Every parsed alarm field is shown: name, severity, start and duration on the row; id, type and status under the name.
    ...alarms.map((a) => ({
      alarm: true,
      label: a.threshold ?? 'Unnamed alarm',
      sub: [a.id && `ID ${a.id}`, a.type && `Type ${a.type}`, a.status && `Status ${a.status}`].filter(Boolean).join(' · ') || null,
      value: `${a.severity ?? 'Alarm'} · since ${a.start ?? '—'} · ${a.duration ?? 'active'}`,
      tag: a.severityTone === 'bad' ? { text: 'Critical', tone: 'check' } : null,
    })),
    ...fieldsOf([['comm_status', 'Data link', /ONLINE/i.test(g('comm_status').value ?? '') ? (n('data_miss_status') ? 'Online, but data is missing' : 'Online') : undefined], 'data_miss_status',
      'node_gtw_status', 'node_ats_status', 'node_pmm_status', 'node_ful_status', 'node_bim_status', 'node_bam_status', 'snmp_status',
      'door1_status', 'door_db_status', 'fuel_enclosure', 'e_fence_alarm', 'atw_vibration_1', 'atw_vibration_2', 'smoke', 'water']),
  ];

  // ---------- fallback brief (same shape as the n8n answer) for when the AI is unavailable
  const seen = new Set();
  const untrusted = (clean?.issues ?? []).filter((v) => ['untrusted', 'invalid'].includes(v.status))
    .filter((v) => (seen.has(v.label) ? false : seen.add(v.label)))
    .map((v) => `${PLAIN[String(v.path).replace(/\[\d+\]/g, '')] ?? v.label} (${show(v)}${v.unit ? ` ${v.unit}` : ''}): ${v.reason}`);
  const fallback = {
    needs_attention: [...lines, ...alarms.map((a) => `${a.severity ?? 'Alarm'} alarm ${a.threshold ?? ''} has been active for ${a.duration ?? 'a while'}.`)],
    do_not_trust: untrusted,
    healthy: [
      x.dcV != null && !dcLow ? `Site voltage is ${fmt(x.dcV)} V, above its ${fmt(x.dcLimit, 0)} V limit.` : null,
      x.solarKw ? `Solar is producing ${fmt(x.solarKw)} kW from ${x.solarComm ?? '?'} of ${x.solarInstalled ?? '?'} strings.` : null,
      offline.length < x.nodesKnown ? `${x.nodesKnown - offline.length} of ${x.nodesTotal} monitoring devices are online.` : null,
      x.battRuntime ? `The battery has supplied the site for ${x.battRuntime} today.` : null,
    ].filter(Boolean),
  };
  summary.fallback = fallback;

  for (const c of [power, solar, battery, fuel, alarmsCard]) c.status = { text: STATUS_WORD[c.tag.tone] ?? 'Watch', tone: c.tag.tone };
  return { summary, cards: [power, solar, battery, fuel, alarmsCard] };
}
