// Sprint 2 check of the n8n agent: `node scripts/test-webhook.mjs [path/to/snapshot.json]`
// Reads the webhook URL and token from config/local.json (git-ignored).
// Sends the repo prompt plus a basic cleaned summary; Sprint 3 replaces this summary with src/ai/buildSummary.js.

import { readFileSync, existsSync } from 'node:fs';
import { cleanSnapshot } from '../src/data/clean.js';
import { parseAlarms } from '../src/data/alarms.js';
import { calculate } from '../src/data/calculate.js';

const root = new URL('..', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');

const localPath = new URL('config/local.json', root);
if (!existsSync(localPath)) {
  console.error('Missing config/local.json. Copy config/local.example.json and fill in the webhook URL and token.');
  process.exit(1);
}
const local = JSON.parse(readFileSync(localPath, 'utf8'));
if (!local.aiWebhookUrl || local.aiWebhookUrl.includes('REPLACE_ME')) {
  console.error('Set aiWebhookUrl and aiWebhookToken in config/local.json first.');
  process.exit(1);
}

const rules = JSON.parse(read('config/rules.json'));
const labels = JSON.parse(read('config/labels.json'));
const snapshotPath = process.argv[2] ?? 'data/snapshot.json';
const raw = JSON.parse(readFileSync(new URL(snapshotPath, root), 'utf8'));

const clean = cleanSnapshot(raw, rules, labels);
const alarms = parseAlarms(clean.alarmsRaw, labels);
const calc = calculate(clean, labels);
const summary = {
  site: `${clean.fields.site_name?.value} — ${clean.fields.site_code?.value}`,
  updateTime: clean.fields.update_time?.value,
  powerNow: calc.kpis.powerNow.text,
  metrics: Object.fromEntries(Object.entries(calc.kpis).map(([k, m]) => [k, { value: m.text, status: m.status, reason: m.reason }])),
  alarms: alarms.map((a) => ({ threshold: a.threshold, severity: a.severity, duration: a.duration, status: a.status })),
  notTrusted: clean.issues.map((i) => ({ field: i.label, value: i.raw, status: i.status, reason: i.reason })),
};

const started = Date.now();
const res = await fetch(local.aiWebhookUrl, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', [local.aiWebhookHeader ?? 'X-Brief-Token']: local.aiWebhookToken },
  body: JSON.stringify({ prompt: read('prompts/operator-brief.txt'), summary }),
  signal: AbortSignal.timeout(35000),
});
const text = await res.text();
console.log(`HTTP ${res.status} in ${((Date.now() - started) / 1000).toFixed(1)} s`);
try { console.log(JSON.stringify(JSON.parse(text), null, 2)); } catch { console.log(text); }
