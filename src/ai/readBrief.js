// Read the brief out of the n8n webhook reply. Two shapes are accepted:
//   { "brief": { healthy, needs_attention, do_not_trust }, "generatedAt": "…" }   (Respond to Webhook node)
//   [ { "output": { healthy, needs_attention, do_not_trust } } ]                    (AI Agent node output as-is)
// Returns { brief, generatedAt } or null when neither shape is present.

const LISTS = ['healthy', 'needs_attention', 'do_not_trust'];
const isBrief = (b) => b && typeof b === 'object' && LISTS.every((k) => Array.isArray(b[k]) && b[k].every((x) => typeof x === 'string'));

export function readBrief(data) {
  const item = Array.isArray(data) ? data[0] : data;
  if (!item || typeof item !== 'object') return null;
  const brief = isBrief(item.brief) ? item.brief : isBrief(item.output) ? item.output : null;
  return brief ? { brief, generatedAt: item.generatedAt ?? null } : null;
}

/**
 * The AI brief with any empty problem group filled from the automatic checks, so the page never says
 * "Nothing to report" while the rules found alarms or untrusted readings. `filled` names the groups added.
 */
export function completeBrief(aiBrief, checks) {
  const brief = { ...aiBrief };
  const filled = [];
  for (const k of ['needs_attention', 'do_not_trust']) {
    if (!(brief[k]?.length) && checks?.[k]?.length) {
      brief[k] = checks[k];
      filled.push(k);
    }
  }
  return { brief, filled };
}
