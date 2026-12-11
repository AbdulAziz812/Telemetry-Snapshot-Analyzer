# Delivery status

Every epic in `SCRUM-PLAN.md` is done. This page lists what was delivered, where it differs from the plan, and what is still open.

## Brief requirements

| Brief requirement | Where | Status |
|---|---|---|
| One page that loads the JSON; no raw dump | `src/main.js`, `src/ui/overview.js` (AI summary + five cards + details windows) | ✓ |
| Reviewer sees Harbor Ridge without reading the JSON | Opens on `data/snapshot.json` with nothing to click (US-16.17) | ✓ |
| Alarms as rows: id, type, start, duration, severity, threshold, status | `src/data/alarms.js`; Alarms card → details → "Active alarms" (US-16.18) | ✓ |
| Generator share, battery runtime, fuel vs capacity, solar strings | `src/data/calculate.js`, `src/data/overview.js`; power, battery, fuel and solar cards | ✓ |
| Data-quality list (impossible values, `--`, `N/A`, stale meter time) | `src/data/rules.js`; "Readings you can't rely on" + "Needs a look" in each details window ("Old timestamp" for the 1970 clock) | ✓ |
| AI brief: healthy, needs attention, do not trust | `src/ai/*`, `api/brief.js`, `n8n/workflow.json` | ✓ |
| Brief mentions AC failure, slave SIM, solar-battery, ≥ 2 untrusted values | Coverage check on every answer, one retry, only passing answers cached (US-16.25) | ✓ |
| Prompt kept in the repo | `prompts/operator-brief.txt` | ✓ |
| Treated as an API response; no hardcoded conclusions | `config/*.json`; Import / Paste JSON; `tests/` | ✓ |
| `power_sources` used only as a legend | `src/data/calculate.js` | ✓ |
| No URLs, gateway addresses or lock keys | `stripSensitive`, `npm run check:secrets` | ✓ |
| One-page note | `docs/analysis-note.md` | ✓ |
| Demo | `docs/demo-script.md` | ✓ |

## Delivery

| Item | Where |
|---|---|
| Repository | `github.com/AbdulAziz812/Telemetry-Snapshot-Analyzer`, branch `main` |
| Live site | `https://telemetry-snapshot-analyzer.vercel.app/` (Vercel, deploys on every push to `main`) |
| AI | n8n Cloud workflow; webhook URL and token only in `.env` (local) and Vercel environment variables |

## Verification (12 Dec 2026)

| Check | Result |
|---|---|
| `npm test` | 50 / 50 pass: every rule DQ-01…DQ-16, alarms, calculations, overview cards and details, AI reply shapes, coverage, retry and no-cache |
| `npm run check:secrets` | Pass: all tracked files and the full git history |
| Numbers on screen vs JSON | `docs/qa-checklist.md` |
| Live site | Opens on Harbor Ridge through the pipeline overlay; `/.env`, `/config/local.json`, `/scripts/`, `/tests/` return 404 |
| Live AI, sample snapshot | HTTP 200 through Vercel; coverage ✓ AC Supply Failure, ✓ Slave SIM Active, ✓ Solar + battery, ✓ ≥ 2 untrusted |
| Live AI, new snapshot (Pine Valley — PV-207: Generator source, 3 new alarms, offline nodes) | HTTP 200 through Vercel; brief names all 3 alarms and 4 untrusted readings; coverage passes |
| AI offline or slow | Overlay waits at most 40 s; automatic checks shown with a note (saved brief for the sample) |
| Test snapshots | `data/test-snapshots/` (healthy, critical) import cleanly and change every section |
| Layouts and themes | Light and dark; 1440 px, 1180 px, 375 px: no console errors, no sideways scrolling |

## Changes from the plan (and why)

| Change | Reason |
|---|---|
| **Local proxy `/api/brief`** in `scripts/serve.mjs` instead of the browser calling n8n directly | Keeps the webhook token out of the browser. The proxy also rejects any prompt that differs from the repo file |
| **DQ-16 added** (online but data missing) | `ONLINE_GREEN` together with `data_miss_status = 1` is a contradiction the plan did not cover |
| **DQ-13 is conditional** (rectifier 0 A is flagged only on grid or generator power) | On solar + battery, an idle rectifier is normal. One line in `config/rules.json` changes this |
| **Offline nodes show as "Don't trust"** rather than "Invalid" | The offline reading itself is real; what can't be trusted is the data that node reports |
| **Saved brief** `data/brief.sample.json` | A reviewer without n8n still sees a real brief for the sample snapshot |
| **Redesigned overview** (AI summary + five cards + details windows) instead of five group panels and folded sections | Owner's feedback: a first screen an operator understands at once; evidence one click away (E16) |
| **Vercel** function `api/brief.js` alongside the local proxy | Public link for reviewers; same rules: prompt must match the repo, token from environment variables |
| **Coverage check enforced** (retry once, cache only passing answers, fill empty groups from the checks) | n8n once returned empty problem lists for a new snapshot (BUG-16.13, BUG-16.15) |
| **Sample opens by default; last import kept in the browser** | A reviewer sees Harbor Ridge with no clicks; a refresh does not lose an import |

## Sprint 4 — operator clarity (E15)

Card layout with a status sentence (US-15.15, US-15.1). The view is organized into the five required telemetry groups. Fields shown, moved to Data quality or excluded exactly as in the owner's field map (US-15.4 … US-15.10). The 4 operator states, with issues counted by cause: 10, not 57 (US-15.11). The 5-question test is in `qa-checklist.md` (US-15.13). The AI summary, prompt and saved brief were updated (US-15.14). The follow-up readability pass adds a prominent next-action summary, larger answer-first typography, plain-language labels, expandable card details, and removes the redundant sidebar (US-15.16 … US-15.20).

## Sprint 5 — redesign, import pipeline and deployment (E16)

Triage-first overview with plain titles and status words, donut and gauge charts, details windows with problems first (US-16.1 … US-16.12). Light and dark themes (US-16.13). Visible pipeline on every load and import (US-16.14, US-16.23). Every import calls n8n; last snapshot kept; Harbor Ridge by default (US-16.15 … US-16.17). All alarm fields and "Old timestamp" (US-16.18, US-16.19). Environment variables, test snapshots, plain-word prompt (US-16.20 … US-16.22). Vercel deployment (US-16.8). AI completeness: fill empty groups, coverage check with retry (US-16.24, US-16.25).

## Open items

- **n8n workflow:** `n8n/workflow.json` sets the chat model to temperature 0. The copy in n8n Cloud keeps 0.2 until it is re-imported or the Chat model node is changed by hand.
- **n8n reliability:** n8n Cloud sometimes answers "502 Bad gateway" (4 of 12 calls on 12 Dec 2026). The page retries once and then shows the automatic checks; the cause is on the n8n instance (check its Executions and plan limits).
- **Firefox:** not tested. Only the Chromium engine was used, which is the same engine as Chrome and Edge.
- **Old section renderers:** `src/ui/aiBrief.js`, `alarmsTable.js`, `analytics.js`, `cards.js`, `dataQuality.js`, `header.js`, `rawJson.js` are no longer used by the page since the redesign.
