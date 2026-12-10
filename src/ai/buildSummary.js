// Cleaned summary sent to the AI (US-8.1). Pure: built only from the model the dashboard already shows.
// No raw JSON, no hidden or sensitive fields; every reading carries its status and reason.

import { get } from '../data/clean.js';
import { formatNumber } from '../data/format.js';
import { groupIssues } from '../data/issues.js';
import { buildSiteView } from '../data/siteView.js';

function reading(fields, path, labels, decimals = 2) {
  const v = get(fields, path);
  const meta = labels.fields[path] ?? {};
  let value = null;
  if (v.status !== 'missing') {
    const bin = meta.binary && labels.binary[meta.binary]?.[String(v.value)];
    value = bin ?? (typeof v.value === 'number' ? `${formatNumber(v.value, decimals)}${v.unit ? ` ${v.unit}` : ''}` : String(v.value));
  }
  const out = { name: meta.label ?? path, value: value ?? 'No data', status: v.status };
  if (v.status !== 'ok' && v.reason) out.reason = v.reason;
  return out;
}

/** Plain-English value text for a group of flagged readings: codes decoded, units kept. */
function plainValues(g, labels) {
  const key = g.path.split('.')[0];
  const meta = labels.fields[g.path] ?? labels.fields[key] ?? {};
  const decode = (v) => {
    if (v == null || v === '') return 'empty';
    if (key === 'comm_status') return labels.commStatus[v]?.text ?? String(v);
    const bin = meta.binary && labels.binary[meta.binary]?.[String(v)];
    if (bin) return bin;
    return `${v}${g.unit && typeof v !== 'string' ? ` ${g.unit}` : ''}`;
  };
  if (g.status === 'missing') return `No data${g.values.length > 1 ? ` (${g.values.length} readings)` : ''}`;
  const uniq = [...new Set(g.values.map(decode))];
  if (g.values.length === 1) return uniq[0];
  if (uniq.length === 1) return `${uniq[0]} on all ${g.values.length}`;
  return `${uniq.slice(0, 3).join(', ')}${uniq.length > 3 ? ', …' : ''} (${g.values.length} readings)`;
}

const list = (fields, paths, labels) => paths.map((p) => reading(fields, p, labels));

export function buildSummary(model) {
  const { clean, alarms, calc, labels } = model;
  const f = clean.fields;
  const view = model.view ?? buildSiteView(model);
  const comm = get(f, 'comm_status');
  const site = [get(f, 'site_name').value, get(f, 'site_code').value].filter(Boolean).join(' — ') || 'Unknown site';

  return {
    site,
    classification: get(f, 'site_classification').value ?? null,
    updateTime: get(f, 'update_time').value ?? null,
    singleSnapshot: true,
    siteStatus: view.status.text,
    cards: [...view.headline, ...view.detail].map((c) => ({
      question: c.title, answer: c.answer, state: c.state,
      ...(c.meaning ? { meaning: c.meaning } : {}),
      ...(c.rows.length ? { details: c.rows.map((r) => `${r.label}: ${r.value}`) } : {}),
    })),
    communication: {
      status: { name: 'Communication', value: labels.commStatus[comm.value]?.text ?? String(comm.value ?? 'No data'), status: comm.status, ...(comm.reason ? { reason: comm.reason } : {}) },
      readings: list(f, ['data_miss_status', 'site_outage_status', 'time_diff'], labels),
      nodes: list(f, ['node_gtw_status', 'node_ats_status', 'node_pmm_status', 'node_ful_status', 'node_bim_status', 'node_bam_status', 'snmp_status'], labels),
    },
    power: {
      currentSource: { value: calc.source.text ?? 'No data', status: calc.source.status },
      runtimesToday: calc.runtime.rows.filter((r) => (r.sec ?? 0) > 0 || ['BATT', 'GEN', 'MP'].includes(r.code)).map((r) => ({ source: r.label, duration: r.duration ?? 'No data' })),
      trackedToday: calc.runtime.trackedText,
      readings: list(f, ['genset_state', 'power_availability', 'power_unavailability', 'no_outages'], labels),
    },
    metrics: Object.values(calc.kpis).filter((m) => m.key !== 'powerNow').map((m) => ({
      name: m.label, value: m.status === 'missing' ? 'No data' : m.text, status: m.status,
      ...(m.reason ? { reason: m.reason } : {}), formula: m.formula,
      ...(m.check ? { crossCheck: m.check.text } : {}),
    })),
    dcBus: list(f, ['dc_voltage', 'rectifier_load_i', 'rectifier_battery_i', 'rectifier_current', 'battery_bank_voltage'], labels),
    solar: list(f, ['rectifier_solar_current', 'rectifier_solar_power'], labels),
    fuel: list(f, ['fuel_stats.volume', 'fuel_stats.capacity', 'fuel_stats.raw', 'fuel_consumption_today'], labels),
    alarms: alarms.map((a) => ({ threshold: a.threshold ?? 'No data', severity: a.severity, type: a.type, started: a.start, duration: a.duration ?? 'No data', status: a.status ?? 'No data' })),
    issuesToVerify: view.problems.map((p) => ({ issue: p.title, status: p.status, fields: p.fields })),
    notTrusted: groupIssues(clean.issues, labels).map((g) => ({
      field: g.field,
      value: plainValues(g, labels),
      status: g.status,
      reason: g.reason,
    })),
  };
}
