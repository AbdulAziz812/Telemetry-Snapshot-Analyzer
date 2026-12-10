// Rules engine: applies DQ-03 … DQ-16 from config/rules.json to cleaned values.
// Pure: no DOM. Each flag records status, reason and rule id on the value itself.
// A value keeps its worst status; every reason is kept in `flags`.

import { get } from './clean.js';

const leaves = (node) => {
  if (node == null) return [];
  if (Array.isArray(node)) return node.flatMap(leaves);
  if (typeof node === 'object' && 'status' in node && 'path' in node) return [node];
  if (typeof node === 'object') return Object.values(node).flatMap(leaves);
  return [];
};

const num = (v) => (v && typeof v.value === 'number' ? v.value : null);

function makeFlagger(rank) {
  return function flag(v, status, reason, rule) {
    if (!v || typeof v !== 'object' || !('status' in v)) return;
    v.flags = v.flags ?? [];
    if (v.flags.some((f) => f.rule === rule && f.reason === reason)) return;
    v.flags.push({ status, reason, rule });
    if (v.status === 'missing') return; // no value to judge; "No data" stays
    if ((rank[status] ?? 0) > (rank[v.status] ?? 0)) {
      v.status = status;
      v.reason = reason;
      v.rule = rule;
    }
  };
}

/** "01 January 1970 | 05:00 AM" or "2026-12-09 00:40" → year number. */
function yearOf(text) {
  const m = /\b(19|20)\d{2}\b/.exec(String(text ?? ''));
  return m ? Number(m[0]) : null;
}

const fmt = (n, unit) => `${Number.isInteger(n) ? n : Number(n.toFixed(2))}${unit ? ` ${unit}` : ''}`;

export function applyRules(fields, ctx, rules) {
  const flag = makeFlagger(rules.statusRank);
  const { limits, fieldGroups: g, contradictions: c } = rules;
  const at = (path) => get(fields, path);

  // DQ-03 temperature outside physical range → invalid; exact 0 on indoor sensors → suspicious
  for (const key of g.temperature) {
    for (const v of leaves(fields[key])) {
      const n = num(v);
      if (n == null) continue;
      const { min, max, rule } = limits.temperatureC;
      if (n < min || n > max) flag(v, 'invalid', `${fmt(n, '°C')} is outside the possible range (${min} to ${max} °C)`, rule);
    }
  }
  for (const key of g.temperatureZeroSuspicious ?? []) {
    for (const v of leaves(fields[key])) {
      if (num(v) === 0) flag(v, 'suspicious', 'Reads exactly 0 °C; the sensor is probably not connected', limits.temperatureC.rule);
    }
  }

  // DQ-04 negative power → invalid
  for (const key of g.powerKw) {
    for (const v of leaves(fields[key])) {
      const n = num(v);
      if (n != null && n < limits.powerKwMin.min) flag(v, 'invalid', `Negative power (${fmt(n, 'kW')}) is not possible here`, limits.powerKwMin.rule);
    }
  }

  // DQ-05 DC voltage outside the 48 V system window → invalid
  for (const key of g.dcVoltage) {
    for (const v of leaves(fields[key])) {
      const n = num(v);
      const { min, max, rule } = limits.dcVoltageV;
      if (n != null && (n < min || n > max)) flag(v, 'invalid', `${fmt(n, 'V')} is outside the DC range (${min}–${max} V)`, rule);
    }
  }

  // DQ-06 timestamps before a sane year → stale
  for (const key of g.timestamps) {
    const v = fields[key];
    const y = yearOf(v?.value);
    if (y != null && y < limits.staleBeforeYear.year) flag(v, 'stale', `Timestamp is from ${y}; the clock was never set`, limits.staleBeforeYear.rule);
  }

  // DQ-07 update older than the freshness limit → stale
  {
    const { max, field, appliesTo, rule } = limits.freshnessMinutes;
    const n = num(fields[field]);
    if (n != null && n > max) {
      flag(fields[appliesTo], 'stale', `Last update was ${n} min ago (limit ${max} min)`, rule);
      flag(fields[field], 'stale', `Older than ${max} min`, rule);
    }
  }

  // DQ-08 node offline → everything it owns is untrusted
  for (const [nodeKey, node] of Object.entries(rules.nodeOwnership)) {
    if (nodeKey.startsWith('_')) continue;
    if (num(fields[nodeKey]) !== 0) continue;
    flag(fields[nodeKey], 'untrusted', `${node.name} node is offline; its readings can't be trusted`, 'DQ-08');
    for (const owned of node.owns) {
      for (const v of leaves(fields[owned])) flag(v, 'untrusted', `${node.name} node is offline`, 'DQ-08');
    }
  }

  // DQ-09 every battery cell 0 V while the DC bus is live → invalid
  {
    const r = c.batteryCellsZero;
    const dc = num(fields[r.dcField]);
    const cells = r.cells.flatMap((k) => leaves(fields[k]));
    const numeric = cells.filter((v) => num(v) != null);
    if (dc != null && dc > r.dcAboveV && numeric.length && numeric.every((v) => num(v) === 0)) {
      for (const v of numeric) flag(v, 'invalid', `All battery cells read 0 V while the DC bus is ${fmt(dc, 'V')}`, r.rule);
    }
  }

  // DQ-10 generator ran but no fuel used / tank reads 0 → suspicious
  {
    const r = c.genRanButFuelZero;
    const ran = r.runtimeFields.map((p) => num(at(p))).find((n) => n != null && n > 0);
    if (ran) {
      const mins = Math.round(ran / 60);
      const ranText = `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m`;
      for (const p of r.fuelFields) {
        const v = at(p);
        if (num(v) === 0) flag(v, 'suspicious', `Reads 0 but the generator ran ${ranText} today`, r.rule);
      }
    }
  }

  // DQ-11 current flowing but power reads 0 → suspicious
  for (const [ip, pp] of c.currentWithoutPower.pairs) {
    const i = num(at(ip));
    const p = at(pp);
    if (i != null && i > 0 && num(p) === 0) flag(p, 'suspicious', `Power is 0 while current is ${fmt(i, 'A')}`, c.currentWithoutPower.rule);
  }

  // DQ-12 mains at 0 V but frequency / power factor still reported → suspicious
  {
    const r = c.mainsZeroButReadings;
    const volts = leaves(fields[r.voltageField]).map(num).filter((n) => n != null);
    if (volts.length && volts.every((n) => n === 0)) {
      for (const k of r.readingFields) {
        for (const v of leaves(fields[k])) {
          if (num(v) != null && num(v) !== 0) flag(v, 'suspicious', `Reported while mains voltage is 0 V on every phase`, r.rule);
        }
      }
    }
  }

  // DQ-13 rectifier gives 0 A while load > 0, only when the source needs the rectifier → suspicious
  {
    const r = c.rectifierZeroWhileLoad;
    const src = String(fields.power_source?.value ?? '');
    const load = num(fields[r.loadField]);
    if (r.onlyWhenSourceIn.includes(src) && load != null && load > 0 && num(fields[r.currentField]) === 0) {
      flag(fields[r.currentField], 'suspicious', `Rectifier gives 0 A while load is ${fmt(load, 'A')} on ${src}`, r.rule);
    }
  }

  // DQ-14 codes outside known sets → unknown_code
  for (const [key, allowed] of Object.entries(rules.knownCodes)) {
    if (key.startsWith('_')) continue;
    const v = fields[key];
    const n = num(v);
    if (n != null && !allowed.includes(n)) flag(v, 'unknown_code', `Code ${n} has no documented meaning`, 'DQ-14');
  }
  {
    const used = fields[rules.legendCheck.field];
    if (used && typeof used === 'object') {
      for (const [code, v] of Object.entries(used)) {
        if (!Object.prototype.hasOwnProperty.call(ctx.legend, code) && (num(v) ?? 0) > 0) flag(v, 'unknown_code', `Source code "${code}" is not in the legend`, rules.legendCheck.rule);
      }
    }
  }

  // DQ-15 triggered sensor with no alarm mentioning it → suspicious
  {
    const alarmText = ctx.alarmsRaw.map((a) => `${a?.threshold ?? ''} ${a?.type ?? ''}`.toLowerCase()).join(' | ');
    for (const [key, words] of Object.entries(rules.sensorAlarmMatch)) {
      if (key.startsWith('_')) continue;
      const v = fields[key];
      if (num(v) === 1 && !words.some((w) => alarmText.includes(w))) {
        flag(v, 'suspicious', 'Triggered, but no active alarm matches it', 'DQ-15');
      }
    }
  }

  // DQ-16 link says online but the gateway reports missing data → suspicious
  {
    const r = c.onlineButDataMissing;
    const comm = fields[r.commField];
    if (r.onlineValues.includes(comm?.value) && num(fields[r.missField]) === 1) {
      const why = 'Link shows online, but the gateway reports missing data';
      flag(comm, 'suspicious', why, r.rule);
      flag(fields[r.missField], 'suspicious', why, r.rule);
    }
  }

  return fields;
}
