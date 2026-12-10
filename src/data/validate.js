// Shape check for any loaded JSON (US-2.3, US-2.5). Pure.

/**
 * @returns {{ ok: boolean, empty?: boolean, message?: string, matched?: string[] }}
 */
export function validateShape(data, rules) {
  if (data == null) return { ok: false, empty: true, message: 'No telemetry data received.' };
  if (typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, message: 'Invalid file. Expected telemetry format (a JSON object).' };
  }
  if (Object.keys(data).length === 0) return { ok: false, empty: true, message: 'No telemetry data received.' };
  const { expectedKeys, minMatches } = rules.shape;
  const matched = expectedKeys.filter((k) => k in data);
  if (matched.length < minMatches) {
    return { ok: false, matched, message: `Invalid file. Expected telemetry format (found ${matched.length} of the expected fields, need ${minMatches}).` };
  }
  return { ok: true, matched };
}

/** Parse text into JSON with a friendly error. */
export function parseJsonText(text) {
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch (err) {
    return { ok: false, message: `Invalid file. Not valid JSON (${err.message}).` };
  }
}
