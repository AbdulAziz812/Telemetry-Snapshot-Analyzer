// Pre-push secrets check (US-13.5, US-9.1). Run: npm run check:secrets
// Scans every file git tracks AND every past version in history for keys, tokens,
// production URLs, IP / gateway addresses and lock keys. Exit code 1 on any finding.

import { execFileSync } from 'node:child_process';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

// Allowed on purpose: local dev origin, placeholders, schema/docs hosts, and the brief's example in tests.
const ALLOW = [
  /https?:\/\/localhost(:\d+)?/i,
  /https?:\/\/127\.0\.0\.1(:\d+)?/,
  /^127\.0\.0\.1$/,          // loopback only
  /^http:\/\/x$/,             // dummy base for URL parsing
  /YOUR-WORKSPACE/,
  /REPLACE_ME/,
  /https?:\/\/example\.com/i,
  /^https:\/\/github\.com\/$/,   // README handover placeholder (github.com/<you>/<repo>)
  /https?:\/\/www\.w3\.org/i,
  /^https:\/\/openapi\.vercel\.sh\/vercel\.json$/,   // public vercel.json schema
  /^https:\/\/telemetry-snapshot-analyzer\.vercel\.app\//,   // this project's own live site (docs only)
  /^https:\/\/github\.com\/AbdulAziz812\/Telemetry-Snapshot-Analyzer/,   // this project's own repository (docs only)
  /https?:\/\/claude\.com\/claude-code/i,
  /noreply@anthropic\.com/,
];

const PATTERNS = [
  { name: 'OpenAI-style key', re: /\bsk-(proj-)?[A-Za-z0-9_-]{20,}/ },
  { name: 'Anthropic key', re: /\bsk-ant-[A-Za-z0-9_-]{20,}/ },
  { name: 'GitHub token', re: /\bgh[pousr]_[A-Za-z0-9]{30,}/ },
  { name: 'AWS access key', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'Private key block', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'Bearer / token value', re: /\b(bearer|token|api[_-]?key|secret|password)\b["']?\s*[:=]\s*["'][^"'\s]{12,}["']/i },
  { name: 'n8n webhook URL', re: /https?:\/\/[a-z0-9-]+\.app\.n8n\.cloud\/webhook[^\s"']*/i },
  { name: 'URL', re: /https?:\/\/[^\s"'<>)]+/i },
  { name: 'IPv4 address', re: /\b(?:\d{1,3}\.){3}\d{1,3}\b/ },
  { name: 'Lock key', re: /\block[_-]?key\b["']?\s*[:=]/i },
];

const FORBIDDEN_FILES = [/(^|\/)\.env$/, /(^|\/)config\/local\.json$/, /\.pem$/, /\.key$/];
// Test fixtures hold fake URLs / IPs / lock keys on purpose (to prove they get stripped).
// They are still scanned for real keys and tokens.
const FIXTURES = /^tests\//;
const FIXTURE_OK = new Set(['URL', 'IPv4 address', 'Lock key']);

const SKIP = [/\.webp$/, /\.png$/, /\.ico$/, /package-lock\.json$/];

function scanText(text, where, findings) {
  text.split('\n').forEach((line, i) => {
    for (const { name, re } of PATTERNS) {
      if (FIXTURES.test(where.replace(/^history \S+ /, '')) && FIXTURE_OK.has(name)) continue;
      const m = re.exec(line);
      if (!m) continue;
      if (ALLOW.some((a) => a.test(m[0]))) continue;
      if (name === 'IPv4 address' && /^\d+\.\d+\.\d+\.\d+$/.test(m[0]) && m[0].split('.').some((n) => Number(n) > 255)) continue;
      findings.push(`${where}:${i + 1}  ${name}: ${m[0].slice(0, 60)}`);
    }
  });
}

const findings = [];

// 1. Files in the working tree that git tracks
for (const file of git('ls-files').split('\n').filter(Boolean)) {
  if (FORBIDDEN_FILES.some((r) => r.test(file))) findings.push(`${file}  Secret file is tracked by git`);
  if (SKIP.some((r) => r.test(file))) continue;
  let text;
  try { text = git('show', `HEAD:${file}`); } catch { continue; }
  scanText(text, file, findings);
}

// 2. Every added line in history (catches secrets committed then deleted)
const history = git('log', '--all', '-p', '--no-color', '--unified=0', '--format=commit %h');
let commit = '';
let file = '';
for (const line of history.split('\n')) {
  if (line.startsWith('commit ')) { commit = line.slice(7); continue; }
  if (line.startsWith('+++ b/')) {
    file = line.slice(6);
    if (FORBIDDEN_FILES.some((r) => r.test(file))) findings.push(`history ${commit} ${file}  Secret file was committed`);
    continue;
  }
  if (line.startsWith('+') && !line.startsWith('+++') && !SKIP.some((r) => r.test(file))) {
    scanText(line.slice(1), `history ${commit} ${file}`, findings);
  }
}

const unique = [...new Set(findings)];
if (unique.length) {
  console.error(`✕ Secrets check failed (${unique.length} finding${unique.length === 1 ? '' : 's'}):`);
  for (const f of unique) console.error(`  ${f}`);
  process.exit(1);
}
console.log('✓ Secrets check passed: no keys, tokens, URLs, IP addresses or lock keys in tracked files or history.');
