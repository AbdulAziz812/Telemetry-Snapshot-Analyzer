// Alarm parsing: raw alarm objects → clean rows (US-4.1 … US-4.5).

import { stripHtml } from './clean.js';
import { formatDuration, formatGatewayTime } from './format.js';

const text = (v) => {
  if (v === null || v === undefined) return null;
  const t = stripHtml(v);
  return t === '' ? null : t;
};

/**
 * @param {Array} rawAlarms the snapshot's `alarms` array (any length)
 * @param {object} labels   config/labels.json
 * @returns rows with id, type, start, duration, severity, threshold, status
 */
export function parseAlarms(rawAlarms, labels) {
  if (!Array.isArray(rawAlarms)) return [];
  return rawAlarms
    .filter((a) => a && typeof a === 'object')
    .map((a) => {
      const sev = text(a.severity);
      const sevMeta = (sev && labels.severities[sev]) || labels.severities._default;
      const durationSec = Number(a.duration_sec);
      return {
        id: text(a.id),
        type: text(a.type),
        startRaw: text(a.start),
        start: formatGatewayTime(a.start) ?? text(a.start),
        durationSec: Number.isFinite(durationSec) ? durationSec : null,
        duration: Number.isFinite(durationSec) ? formatDuration(durationSec) : null,
        severity: sev ?? sevMeta.text,
        severityTone: sevMeta.tone,
        threshold: text(a.threshold),
        status: text(a.status),
      };
    });
}
