// Coverage check (US-8.7): does the brief mention what the data says it must?
// Expectations come from the snapshot (alarms, power source, flagged values), not from fixed text.

const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9%.+ ]+/g, ' ').replace(/\s+/g, ' ');

/** Key words of a phrase, e.g. "AC Supply Failure" → ["ac", "supply", "failure"]. */
const words = (s) => norm(s).split(' ').filter((w) => w.length >= 2 && !['the', 'and', 'active', 'only'].includes(w));

/** True when most key words of `phrase` appear in `text`. */
function mentions(text, phrase) {
  const w = words(phrase);
  if (!w.length) return true;
  const hits = w.filter((x) => text.includes(x)).length;
  return hits / w.length >= 0.67;
}

export function checkCoverage(brief, summary, minUntrusted = 2) {
  const all = norm([...(brief.healthy ?? []), ...(brief.needs_attention ?? []), ...(brief.do_not_trust ?? [])].join(' '));
  const attention = norm((brief.needs_attention ?? []).join(' '));
  const dnt = brief.do_not_trust ?? [];

  const checks = [];
  for (const a of summary.alarms) {
    if (a.threshold && a.threshold !== 'No data') {
      checks.push({ label: `Alarm: ${a.threshold}`, ok: mentions(attention, a.threshold) });
    }
  }
  if (summary.power?.currentSource?.value && summary.power.currentSource.value !== 'No data') {
    checks.push({ label: `Power source: ${summary.power.currentSource.value}`, ok: mentions(all, summary.power.currentSource.value) });
  }
  const need = Math.min(minUntrusted, summary.notTrusted.filter((n) => n.status !== 'missing').length);
  if (need > 0) checks.push({ label: `≥ ${need} untrusted values`, ok: dnt.length >= need });

  return { ok: checks.every((c) => c.ok), checks };
}
