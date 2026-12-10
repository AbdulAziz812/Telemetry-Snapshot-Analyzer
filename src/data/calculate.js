// Calculation layer: derived numbers from cleaned values. No DOM, no hardcoded results.
// Formulas are returned with each metric so the UI and the note can show them.

import { get } from './clean.js';
import { formatDuration, hmToSeconds } from './format.js';

const DAY_SEC = 24 * 3600;

const metric = (key, label, fields) => ({ key, label, value: null, unit: null, text: null, status: 'ok', reason: null, formula: null, ...fields });
const missing = (key, label, reason, formula) => metric(key, label, { status: 'missing', reason, formula });

/** Seconds per source code from `power_sources_used` (string seconds are already coerced). */
export function runtimeBreakdown(fields, labels) {
  const used = fields.power_sources_used;
  if (!used || typeof used !== 'object') return { rows: [], trackedSec: null };
  const rows = Object.entries(used).map(([code, v]) => ({
    code,
    label: labels.powerSources[code]?.text ?? `${code} (not in legend)`,
    tone: labels.powerSources[code]?.tone ?? 'none',
    sec: typeof v.value === 'number' ? v.value : null,
    status: v.status,
  }));
  const trackedSec = rows.reduce((s, r) => s + (r.sec ?? 0), 0);
  for (const r of rows) {
    r.duration = formatDuration(r.sec);
    r.pct = trackedSec > 0 && r.sec != null ? (r.sec / trackedSec) * 100 : null;
  }
  return { rows, trackedSec };
}

/** Decode `power_source` using `power_sources` as a legend only (US-3.10). */
export function decodePowerSource(fields, legend, labels) {
  const v = get(fields, 'power_source');
  if (v.status === 'missing') return { code: null, text: null, tone: 'none', inLegend: false, status: 'missing', reason: v.reason };
  const code = String(v.value);
  const meta = labels.powerSources[code];
  const inLegend = Object.prototype.hasOwnProperty.call(legend, code);
  return {
    code,
    legendId: inLegend ? legend[code] : null,
    text: meta?.text ?? code,
    tone: meta?.tone ?? 'none',
    inLegend,
    status: inLegend ? 'ok' : 'unknown_code',
    reason: inLegend ? null : `"${code}" is not in the power-source legend`,
  };
}

export function calculate(clean, labels) {
  const { fields, legend } = clean;
  const { rows, trackedSec } = runtimeBreakdown(fields, labels);
  const secOf = (code) => rows.find((r) => r.code === code)?.sec ?? null;

  // Generator share of tracked time (FR-30)
  const genSec = secOf('GEN');
  const reported = get(fields, 'gen_runtime_today_per');
  const genShare = genSec == null || !trackedSec
    ? missing('genShare', 'Generator share', 'Generator or tracked runtime not reported', 'GEN ÷ (sum of power_sources_used)')
    : metric('genShare', 'Generator share', {
        value: (genSec / trackedSec) * 100,
        unit: '%',
        text: `${((genSec / trackedSec) * 100).toFixed(2)}%`,
        formula: `${genSec} s ÷ ${trackedSec} s tracked`,
        secondary: `${((genSec / DAY_SEC) * 100).toFixed(1)}% of 24 h`,
        reported: typeof reported.value === 'number' ? reported.value : null,
      });

  // Battery runtime today (FR-31)
  const battSec = secOf('BATT') ?? hmToSeconds(get(fields, 'batt_runtime_today').value);
  const battery = battSec == null
    ? missing('battery', 'Battery runtime', 'Battery runtime not reported', 'power_sources_used.BATT')
    : metric('battery', 'Battery runtime', {
        value: battSec, unit: 's', text: formatDuration(battSec),
        formula: `power_sources_used.BATT = ${battSec} s`,
        secondary: trackedSec ? `${((battSec / trackedSec) * 100).toFixed(1)}% of tracked time` : null,
      });

  // Fuel volume vs capacity (FR-32)
  const vol = get(fields, 'fuel_stats.volume');
  const cap = get(fields, 'fuel_stats.capacity');
  const fuel = typeof vol.value !== 'number' || typeof cap.value !== 'number' || cap.value <= 0
    ? missing('fuel', 'Fuel level', 'Fuel volume or capacity not reported', 'volume ÷ capacity')
    : metric('fuel', 'Fuel level', {
        value: (vol.value / cap.value) * 100, unit: '%',
        text: `${((vol.value / cap.value) * 100).toFixed(0)}%`,
        formula: `${vol.value} L ÷ ${cap.value} L`,
        secondary: `${vol.value} / ${cap.value} L`,
        status: vol.status === 'ok' && cap.status === 'ok' ? 'ok' : vol.status,
      });

  // Solar strings communicating vs installed (FR-33)
  const inst = get(fields, 'rectifier_solar_installed');
  const comm = get(fields, 'rectifier_solar_communicating');
  const solar = typeof inst.value !== 'number' || typeof comm.value !== 'number'
    ? missing('solar', 'Solar strings', 'Solar string counts not reported', 'communicating ÷ installed')
    : metric('solar', 'Solar strings', {
        value: inst.value > 0 ? (comm.value / inst.value) * 100 : null, unit: '%',
        text: `${comm.value} / ${inst.value}`,
        formula: `${comm.value} communicating ÷ ${inst.value} installed`,
        secondary: inst.value > 0 ? `${((comm.value / inst.value) * 100).toFixed(0)}% communicating` : null,
        status: comm.value < inst.value ? 'suspicious' : 'ok',
        reason: comm.value < inst.value ? 'Not all installed strings are communicating' : null,
      });

  const source = decodePowerSource(fields, legend, labels);
  const powerNow = metric('powerNow', 'Power now', {
    value: source.code, text: source.text ?? 'No data', status: source.status, reason: source.reason,
    formula: 'power_source decoded with the power_sources legend',
    secondary: source.inLegend ? `Code ${source.legendId}` : null,
  });

  return {
    kpis: { powerNow, genShare, battery, fuel, solar },
    runtime: { rows, trackedSec, trackedText: formatDuration(trackedSec) },
    source,
  };
}
