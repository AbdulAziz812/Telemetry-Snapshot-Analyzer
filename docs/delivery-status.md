# Delivery status

Every epic in `SCRUM-PLAN.md` is done. This page lists what was delivered, where it differs from the plan, and what is still open.

## Brief requirements

| Brief requirement | Where | Status |
|---|---|---|
| One page that loads the JSON, five groups, no raw dump | `src/main.js`, `src/ui/*` | ✓ |
| Alarms as rows: id, type, start, duration, severity, threshold, status | `src/data/alarms.js`, `src/ui/alarmsTable.js` | ✓ |
| Generator share, battery runtime, fuel vs capacity, solar strings | `src/data/calculate.js`, `src/ui/analytics.js` | ✓ |
| Data-quality list (impossible values, `--`, `N/A`, stale meter time) | `src/data/rules.js`, `src/ui/dataQuality.js` | ✓ |
| AI brief: healthy, needs attention, do not trust | `src/ai/*`, `n8n/workflow.json`, `src/ui/aiBrief.js` | ✓ |
| Prompt kept in the repo | `prompts/operator-brief.txt` | ✓ |
| Treated as an API response; no hardcoded conclusions | `config/*.json`, Load new JSON, `tests/` | ✓ |
| `power_sources` used only as a legend | `src/data/calculate.js` | ✓ |
| No URLs, gateway addresses or lock keys | `stripSensitive`, `npm run check:secrets` | ✓ |
| Site name stays "Harbor Ridge — HR-104" | built from `site_name` + `site_code` | ✓ |
| One-page note | `docs/analysis-note.md` | ✓ |
| Demo | `docs/demo-script.md` | ✓ |

## Verification

| Check | Result |
|---|---|
| `npm test` | 37 / 37 pass: every rule DQ-01…DQ-16, alarms, calculations, shape check, operator view, AI summary, coverage |
| `npm run check:secrets` | Pass: all tracked files and the full git history |
| Numbers on screen vs JSON | `docs/qa-checklist.md`: every value ticked |
| Live AI, sample snapshot | HTTP 200; coverage ✓ AC Supply Failure, ✓ Slave SIM Active, ✓ Solar + battery, ✓ ≥ 2 untrusted |
| Live AI, `tests/fixtures/modified-snapshot.json` (new site, Generator source, new alarms) | HTTP 200 from `test-webhook.mjs` and through the dashboard; coverage ✓ High Temperature, ✓ Door Open, ✓ Generator, ✓ ≥ 2 untrusted |
| AI offline | Saved brief for the sample; "AI brief unavailable" + Retry otherwise; rest of page unaffected |
| Layouts | 1440 px, 800 px, 375 px mobile: no console errors, no sideways scrolling |
| Design | `docs/design/design-check.md`: side by side with the reference |

## Changes from the plan (and why)

| Change | Reason |
|---|---|
| **Local proxy `/api/brief`** in `scripts/serve.mjs` instead of the browser calling n8n directly | Keeps the webhook token out of the browser. The proxy also rejects any prompt that differs from the repo file |
| **DQ-16 added** (online but data missing) | `ONLINE_GREEN` together with `data_miss_status = 1` is a contradiction the plan did not cover |
| **DQ-13 is conditional** (rectifier 0 A is flagged only on grid or generator power) | On solar + battery, an idle rectifier is normal. One line in `config/rules.json` changes this |
| **Offline nodes show as "Don't trust"** rather than "Invalid" | The offline reading itself is real; what can't be trusted is the data that node reports |
| **Saved brief** `data/brief.sample.json` | A reviewer without n8n still sees a real brief for the sample snapshot |

## Sprint 4 — operator clarity (E15)

Card layout with a status sentence (US-15.15, US-15.1). The view is organized into the five required telemetry groups. Fields shown, moved to Data quality or excluded exactly as in the owner's field map (US-15.4 … US-15.10). The 4 operator states, with issues counted by cause: 10, not 57 (US-15.11). The 5-question test is in `qa-checklist.md` (US-15.13). The AI summary, prompt and saved brief were updated (US-15.14). The follow-up readability pass adds a prominent next-action summary, larger answer-first typography, plain-language labels, expandable card details, and removes the redundant sidebar (US-15.16 … US-15.20).

## Open items

- **Firefox:** not tested. Only the Chromium engine was used, which is the same engine as Chrome and Edge.
- **n8n retry:** the exported workflow retries the AI step once. The copy already imported into n8n Cloud does not have this until **Retry On Fail** is switched on in the agent node.
- **Push:** nothing has been pushed. The owner creates a private GitHub repo and pushes it (see the README, "Repository and handover").
