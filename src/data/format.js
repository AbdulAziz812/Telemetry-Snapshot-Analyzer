// Small, pure formatting helpers shared by data and UI layers.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 22380 → "6h 13m". Null-safe. */
export function formatDuration(sec) {
  if (sec == null || !Number.isFinite(sec) || sec < 0) return null;
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

/** "6:13" → 22380 seconds. */
export function hmToSeconds(text) {
  const m = /^(\d+):(\d{1,2})$/.exec(String(text ?? '').trim());
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 : null;
}

/**
 * Gateway timestamp "2026-12-09 00:40:00+05" → "09 Dec 2026, 00:40".
 * Shown in the gateway's own offset; no timezone conversion (BRD §11).
 */
export function formatGatewayTime(text) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(String(text ?? '').trim());
  if (!m) return null;
  const [, y, mo, d, hh, mm] = m;
  const month = MONTHS[Number(mo) - 1];
  return month ? `${d} ${month} ${y}, ${hh}:${mm}` : null;
}

/** Number with fixed decimals, trimming noise: 49.51 → "49.51", 26.223 → "26.2". */
export function formatNumber(value, decimals = 1) {
  if (value == null || !Number.isFinite(value)) return null;
  const abs = Math.abs(value);
  const d = abs >= 1000 ? 0 : abs >= 100 ? Math.min(decimals, 1) : decimals;
  return value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d });
}
