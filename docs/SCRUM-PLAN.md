# Scrum Plan — Site Telemetry Dashboard (Harbor Ridge — HR-104)

Companion to [BRD.md](BRD.md). Every story traces back to a BRD requirement and to a line of the brief (see §7, Traceability).

---

## 1. Team and roles

| Role | Who | Responsibility |
|---|---|---|
| Product Owner | Reviewer / hiring panel (proxy: candidate) | Owns the brief, accepts stories |
| Scrum Master | Candidate | Keeps sprints on track, removes blockers |
| Development team | Candidate | Builds, tests, documents |

## 2. Sprint setup

| Item | Value |
|---|---|
| Sprint length | 1 day |
| Number of sprints | 3 |
| Estimation | Story points (1 = trivial, 2 = small, 3 = medium) |
| Total scope | 129 points |
| Ceremonies (compressed) | Planning 15 min · Daily check 5 min · Review / demo 15 min · Retro 10 min |

| Sprint | Goal | Points |
|---|---|---|
| Sprint 1 | Repo set up; load the JSON, clean it, parse alarms, render the five groups in the reference styling | 46 |
| Sprint 2 | Full rules engine, analytics panel, data-quality list, load-new-JSON, n8n agent skeleton | 44 |
| Sprint 3 | n8n agent complete, AI brief on page, security, QA, note, repo handover, design check, demo | 39 |

## 3. Definition of Ready

- Story has clear acceptance criteria.
- Source JSON fields are identified.
- Story is ≤ 3 points (split if larger).
- Dependencies are known.

## 4. Definition of Done

- Acceptance criteria met and checked against `data/snapshot.json`.
- No hardcoded verdicts; rules and limits come from `config/`.
- No console errors; malformed input does not crash the page.
- No URLs, gateway addresses, lock keys or API keys in the UI, prompt or repo.
- Tested with the sample snapshot **and** at least one modified JSON.
- Committed on the sprint branch with a story-ID message (e.g. `US-3.5: …`).
- README / note updated if behaviour changed.

---

## 5. Epics

| Epic | Name | Goal | BRD refs | Points |
|---|---|---|---|---|
| E1 | Project setup | Clean, understandable repo and run scripts | §14, NFR-06, NFR-11 | 4 |
| E2 | Data ingestion | Auto-load, load new JSON, validation, empty states | FR-01…06 | 10 |
| E3 | Cleaning and rules engine | Turn raw values into `{value, unit, status, reason}` | §8, FR-18 | 23 |
| E4 | Alarm parsing | Alarms as structured, dynamic rows | FR-20…24 | 6 |
| E5 | Dashboard UI | Header, KPIs and the five groups | FR-10…18 | 21 |
| E6 | Data analytics | Four metrics with formulas, single-snapshot notice | FR-30…36 | 9 |
| E7 | Data-quality list | All flagged fields with reasons | FR-40…43 | 5 |
| E8 | AI operator brief (dashboard side) | Cleaned summary, prompt, brief on page, fallback | FR-50…57 | 12 |
| E9 | Security and privacy | No sensitive data, safe rendering, key server-side | NFR-01…03 | 3 |
| E10 | QA and verification | Numbers match JSON; works with other JSONs | §15 | 5 |
| E11 | Documentation and demo | Note, README, demo script | §14 | 4 |
| E12 | n8n AI agent | Webhook → AI agent → structured brief, exported to repo | FR-60…67 | 14 |
| E13 | Repository and version control | Local git, safe ignores, story-linked commits, handover | FR-70…76 | 7 |
| E14 | Visual design system | Colours and styling match the reference design via one tokens file | FR-80…83 | 6 |
| E15 | Operator clarity and field alignment | Site understood at a glance without the JSON; fields shown exactly as the field map says | §6, FR-10…18 | 41 |
| E16 | UX reset and operator workflow | Reduce cognitive load; make the next decision obvious; preserve the five telemetry groups | FR-10…18, FR-35 | 16 |
| | | | **Total** | **186** |

---

## 6. Product backlog — user stories

Priority uses MoSCoW: **M** = Must, **S** = Should, **C** = Could.

### E1 — Project setup

| ID | User story | Acceptance criteria | Pts | Pri | Sprint |
|---|---|---|---|---|---|
| US-1.1 | As a developer, I want a clear folder structure so the code is easy to understand. | Folders `data/ config/ src/{data,ai,ui} n8n/ prompts/ public/ scripts/ docs/` exist; README lists them. | 2 | M | 1 |
| US-1.2 | As a reviewer, I want the raw snapshot stored unchanged so I can compare numbers. | `data/snapshot.json` is identical to the brief's JSON. | 1 | M | 1 |
| US-1.3 | As a developer, I want one command to run the app locally. | `npm start` (or equivalent) serves the dashboard; importing the workflow into n8n Cloud is documented in README. | 1 | M | 1 |

### E2 — Data ingestion

| ID | User story | Acceptance criteria | Pts | Pri | Sprint |
|---|---|---|---|---|---|
| US-2.1 | As an operator, I want the dashboard to load the latest snapshot automatically so I see the site on open. | On open, `snapshot.json` is fetched like an API call and rendered with no user action. | 2 | M | 1 |
| US-2.2 | As a reviewer, I want a "Load new JSON" button so I can test other snapshots. | Upload or paste a JSON → whole pipeline re-runs → all sections, analytics, quality list and AI brief update. | 3 | M | 2 |
| US-2.3 | As a reviewer, I want invalid input rejected clearly so the page never breaks. | Bad JSON or wrong shape → message "Invalid file. Expected telemetry format."; previous data stays. | 2 | M | 2 |
| US-2.4 | As a reviewer, I want to reset to the sample snapshot. | "Clear saved snapshot" (Import menu) reloads `snapshot.json` (see US-16.17). | 1 | S | 2 |
| US-2.5 | As an operator, I want a clear empty state when no data exists. | No data → "No telemetry data received" + Retry; no 0s or stale values shown. | 1 | M | 2 |
| US-2.6 | As a reviewer, I want to see which file is loaded and when. | Header shows source name and load time. | 1 | C | 2 |

### E3 — Cleaning and rules engine

| ID | User story | Acceptance criteria | Pts | Pri | Sprint |
|---|---|---|---|---|---|
| US-3.1 | As a developer, I want all rules and limits in a config file so they change without code edits. | `config/rules.json` holds DQ-01…DQ-15 thresholds; `config/labels.json` maps status → icon, colour, text. | 2 | M | 1 |
| US-3.2 | As an operator, I want `--`, `N/A` and empty values shown as "No data". | All such values become `status: missing`, never counted as 0. | 2 | M | 1 |
| US-3.3 | As a developer, I want text numbers converted to numbers. | `"22380"`, `"3"`, `"71.09"` are numeric after cleaning. | 1 | M | 1 |
| US-3.4 | As a developer, I want every value as `{value, unit, status, reason}` so UI and AI share one model. | Clean output follows this shape for all displayed fields. | 3 | M | 1 |
| US-3.5 | As an operator, I want impossible values flagged as invalid. | Fuel temp −33.3 °C, tenant kW −9807.06, out-of-range DC voltage → `invalid` with reason. | 2 | M | 2 |
| US-3.6 | As an operator, I want stale times flagged. | Meter time 01 Jan 1970 → `stale`; update older than limit → `stale`. | 2 | M | 2 |
| US-3.7 | As an operator, I want readings from offline nodes marked untrusted. | BAM = 0 → battery strings, `bam2_*` untrusted; PMM = 0 → meter / mains fields untrusted. | 2 | M | 2 |
| US-3.8 | As an operator, I want contradictions flagged as suspicious. | Gen ran + fuel 0; solar current > 0 + input power 0; mains 0 + 50 Hz / PF 1; rectifier current 0 + load 26 A → `suspicious`. | 3 | M | 2 |
| US-3.9 | As a security owner, I want HTML junk and sensitive data stripped. | HTML tags and empty markup removed; any URL, IP / gateway or lock key dropped. | 2 | M | 1 |
| US-3.10 | As an operator, I want the power source decoded using the legend only. | `power_source` shown as "Solar + battery"; `power_sources` never shown as site data. | 1 | M | 1 |
| US-3.11 | As a developer, I want unit tests for the rules. | Tests cover each DQ rule with the sample and edge cases (missing field, all-good values). | 3 | S | 2 |

### E4 — Alarm parsing

| ID | User story | Acceptance criteria | Pts | Pri | Sprint |
|---|---|---|---|---|---|
| US-4.1 | As an operator, I want alarms as rows with id, type, start, duration, severity, threshold, status. | Both snapshot alarms appear with all 7 fields. | 2 | M | 1 |
| US-4.2 | As an operator, I want alarm text free of HTML. | Any markup in alarm fields is stripped. | 1 | M | 1 |
| US-4.3 | As an operator, I want readable times and durations. | 48900 s → 13h 35m; 51600 s → 14h 20m; start shown as "09 Dec 2026, 00:40". | 1 | M | 1 |
| US-4.4 | As an operator, I want severity shown by colour. | Minor = warning, Event = neutral; unknown severity = neutral default. | 1 | M | 1 |
| US-4.5 | As an operator, I want any number of alarms shown. | Table renders N rows from the array; 0 → "No active alarms". | 1 | M | 1 |

### E5 — Dashboard UI

| ID | User story | Acceptance criteria | Pts | Pri | Sprint |
|---|---|---|---|---|---|
| US-5.1 | As an operator, I want a header with the site identity and overall state. | Shows "Harbor Ridge — HR-104", DG+Solar, brands, update time, comm status, issue count, alarm count. | 2 | M | 1 |
| US-5.2 | As an operator, I want a Site and communication group. | Comm status, data-miss, outage, time diff, 6 node statuses, SNMP, SIM state, physical sensors. | 2 | M | 1 |
| US-5.3 | As an operator, I want a Power source and runtimes group. | Current source, runtime bar (battery 6h 13m / gen 1h 52m / grid 0h 00m), availability, outages 14, generator state "Off". | 3 | M | 1 |
| US-5.4 | As an operator, I want a DC bus and solar group. | DC 49.51 V, load 26.2 A, battery −2.1 A, DU currents, tenant modules, solar 3/3, 22.0 A, 1.09 kW, battery strings. | 3 | M | 1 |
| US-5.5 | As an operator, I want a Fuel group. | Volume / capacity, raw, temperature, consumption, last refill, last theft, total theft. | 2 | M | 1 |
| US-5.6 | As an operator, I want the Active alarms group. | Alarm table from E4 placed in the layout. | 2 | M | 1 |
| US-5.7 | As an operator, I want each value's trust level visible. | Icon + colour + text per status; tooltip shows reason. | 2 | M | 2 |
| US-5.8 | As an operator, I want a KPI row for the key numbers. | Power now, generator share, battery runtime, fuel %, solar strings. | 2 | S | 1 |
| US-5.9 | As a user, I want the page usable on any screen and accessible. | Responsive grid; status never by colour alone; readable contrast. | 2 | S | 3 |
| US-5.10 | As a reviewer, I want optional access to the raw JSON for checking. | Collapsed "View raw JSON" panel, closed by default; not the main view. | 1 | C | 3 |

### E6 — Data analytics

| ID | User story | Acceptance criteria | Pts | Pri | Sprint |
|---|---|---|---|---|---|
| US-6.1 | As an operator, I want the generator share of the day. | Shows 23.09 % = 6720 ÷ 29100; cross-check badge vs `gen_runtime_today_per`. | 2 | M | 2 |
| US-6.2 | As an operator, I want battery runtime today. | Shows 6h 13m from 22380 s; matches `batt_runtime_today`. | 1 | M | 2 |
| US-6.3 | As an operator, I want fuel volume versus tank capacity. | Shows 0 / 558 L (0 %) with "suspicious" flag and reason. | 2 | M | 2 |
| US-6.4 | As an operator, I want solar strings communicating versus installed. | Shows 3 / 3 (100 %). | 1 | M | 2 |
| US-6.5 | As a reviewer, I want each metric's formula and source fields. | Formula and field names shown under each card. | 1 | S | 2 |
| US-6.6 | As a reviewer, I want to know trends are not possible. | Note: "Single snapshot. Trends cannot be calculated." No trend charts. | 1 | M | 2 |
| US-6.7 | As an operator, I want charts to use only trusted values. | Flagged values never plotted as real data. | 1 | M | 2 |

### E7 — Data-quality list

| ID | User story | Acceptance criteria | Pts | Pri | Sprint |
|---|---|---|---|---|---|
| US-7.1 | As an operator, I want a list of every untrustworthy value. | Each row: field, value, status, reason. Includes fuel temp, tenant kW, meter 1970, battery cells, BAM offline, `--`, `N/A`. | 3 | M | 2 |
| US-7.2 | As an operator, I want counts by status. | Badges: invalid / suspicious / stale / no data; total in header. | 1 | S | 2 |
| US-7.3 | As an operator, I want the worst issues first. | Sorted invalid → suspicious → stale → no data. | 1 | S | 2 |

### E8 — AI operator brief

| ID | User story | Acceptance criteria | Pts | Pri | Sprint |
|---|---|---|---|---|---|
| US-8.1 | As a developer, I want a cleaned summary for the AI. | Object has site, update time, power now, runtimes, DC, solar, alarms, untrusted list; no raw junk or sensitive fields. | 3 | M | 3 |
| US-8.2 | As a reviewer, I want the prompt in the repo. | `prompts/operator-brief.txt` exists; instructions only, no conclusions written in. | 2 | M | 3 |
| US-8.4 | As an operator, I want a short brief on the page. | Box with Healthy / Needs attention / Do not trust, labelled "AI-generated". | 2 | M | 3 |
| US-8.5 | As an operator, I want the page to work if the AI fails. | Loading state; on error "AI brief unavailable" + Retry; rest of page unaffected. | 2 | M | 3 |
| US-8.6 | As a cost owner, I want the brief cached per snapshot. | Same snapshot → cached brief; new snapshot → new call. | 1 | C | 3 |
| US-8.7 | As a reviewer, I want proof the brief matches the data. | Coverage check confirms it mentions AC supply failure, slave SIM, solar-battery source and ≥ 2 untrusted values; warns if not. | 2 | S | 3 |

### E9 — Security and privacy

| ID | User story | Acceptance criteria | Pts | Pri | Sprint |
|---|---|---|---|---|---|
| US-9.1 | As a security owner, I want no production URLs, gateway addresses or lock keys anywhere. | Repo, UI and prompt scanned; none found. | 1 | M | 3 |
| US-9.2 | As a security owner, I want uploaded JSON rendered safely. | All text set via `textContent` or escaped; no script injection. | 1 | M | 2 |
| US-9.3 | As a security owner, I want the AI key kept secret. | Key only in n8n's credential store; webhook URL in git-ignored local config; example config has placeholders. | 1 | M | 3 |

### E10 — QA and verification

| ID | User story | Acceptance criteria | Pts | Pri | Sprint |
|---|---|---|---|---|---|
| US-10.1 | As a reviewer, I want every number on screen to match the JSON. | Checklist ticks each displayed value against its source field. | 2 | M | 3 |
| US-10.2 | As a reviewer, I want proof nothing is hardcoded. | Tested with modified JSONs: extra alarms, missing fields, all-good values, new severity. | 2 | M | 3 |
| US-10.3 | As a user, I want it to work in common browsers. | Smoke test in Chrome and Edge / Firefox. | 1 | S | 3 |

### E11 — Documentation and demo

| ID | User story | Acceptance criteria | Pts | Pri | Sprint |
|---|---|---|---|---|---|
| US-11.1 | As a reviewer, I want a one-page note. | `docs/analysis-note.md`: assumptions, formulas, rules, excluded fields. | 2 | M | 3 |
| US-11.2 | As a reviewer, I want a README. | How to run, architecture, how to load a new JSON, AI setup. | 1 | M | 3 |
| US-11.3 | As a reviewer, I want a short demo. | Script: dashboard → numbers vs JSON → load new JSON → AI brief. | 1 | M | 3 |

### E12 — n8n AI agent

| ID | User story | Acceptance criteria | Pts | Pri | Sprint |
|---|---|---|---|---|---|
| US-12.1 | As a developer, I want the n8n Cloud workspace ready for the agent. | Owner's n8n Cloud workspace in use; LLM credential added there by the owner; steps in README. | 1 | M | 2 |
| US-12.2 | As a developer, I want a webhook that receives the dashboard's request. | Webhook node accepts `POST {prompt, summary}`; missing field → 400; CORS "Allowed Origins" = dashboard origin; Header Auth token required (token in git-ignored local config). | 2 | M | 2 |
| US-12.3 | As an operator, I want an AI agent that reads the cleaned summary with the repo prompt. | AI Agent / LLM node: system message = `prompt` from request (text of `prompts/operator-brief.txt`), input = `summary`; model credential only in n8n credential store. | 3 | M | 2 |
| US-12.4 | As a developer, I want the brief in a fixed structure. | Output parser enforces `{healthy: [], needs_attention: [], do_not_trust: []}`; invalid output is retried once, then returns an error. | 2 | M | 3 |
| US-12.5 | As an operator, I want clear responses and errors. | Respond to Webhook returns the JSON brief; error branch returns `{error}` with non-200 status; timeout ≤ 30 s. | 2 | M | 3 |
| US-12.6 | As an operator, I want the dashboard to call the agent. | `src/ai/getBrief.js` reads the webhook URL from local config, sends prompt + summary, renders the response. | 1 | M | 3 |
| US-12.7 | As a reviewer, I want the agent in the repo. | Workflow exported to `n8n/workflow.json` **without credentials**; README has import and credential setup steps. | 1 | M | 3 |
| US-12.8 | As a reviewer, I want proof the agent works on other data. | Tested with the sample and a modified JSON; coverage check (US-8.7) passes for the sample. | 2 | M | 3 |

### E13 — Repository and version control

| ID | User story | Acceptance criteria | Pts | Pri | Sprint |
|---|---|---|---|---|---|
| US-13.1 | As a developer, I want a local git repo with safe ignores from the start. | `git init` on `main`; `.gitignore` covers `.env`, local config, `node_modules/`, caches, n8n data; `.env.example` / example config committed. | 1 | M | 1 |
| US-13.2 | As a reviewer, I want a clean branch history. | Branch per sprint (`sprint-1…3`), merged into `main` at each sprint review. | 1 | S | 1 |
| US-13.3 | As a reviewer, I want commits I can trace to stories. | Every commit message starts with its story ID, e.g. `US-4.1: parse alarms into rows`. | 1 | S | 1 |
| US-13.4 | As a reviewer, I want the prompt versioned in the repo. | `prompts/operator-brief.txt` committed; every prompt change is a commit; n8n uses this text. | 1 | M | 3 |
| US-13.5 | As a security owner, I want a check before anything is pushed. | `scripts/check-secrets` scans files and history for keys, credentials, URLs, gateway addresses, lock keys and `.env`; must pass clean. | 2 | M | 3 |
| US-13.6 | As the project owner, I want the repo ready to push myself. | Handover checklist in README: create a **private** GitHub repo, add remote, push, invite reviewers. Claude does not create or push to any remote. | 1 | M | 3 |

### E14 — Visual design system

| ID | User story | Acceptance criteria | Pts | Pri | Sprint |
|---|---|---|---|---|---|
| US-14.1 | As a reviewer, I want the dashboard to use the reference colours. | `public/styles/tokens.css` holds every colour, radius, shadow and font size from `docs/design/DESIGN-TOKENS.md`; component CSS uses only tokens (no raw hex). | 2 | M | 1 |
| US-14.2 | As a reviewer, I want components styled like the reference. | KPI cards, pills, buttons, dropdown chips, tables, bars and donut follow `DESIGN-TOKENS.md` §6. | 2 | M | 1 |
| US-14.3 | As an operator, I want statuses and severities in the reference palette. | Status and severity colours follow `DESIGN-TOKENS.md` §4, always with icon + text. | 1 | M | 2 |
| US-14.4 | As a reviewer, I want proof the styling matches. | Side-by-side screenshot of the dashboard vs the reference; colour mismatches fixed in tokens only. | 1 | S | 3 |

### E15 — Operator clarity and field alignment

Source: owner's field map (5 groups + excluded fields) and review feedback that the dashboard is hard to read without the JSON.

| ID | Story | Acceptance criteria | Pts | Pri | Sprint |
|---|---|---|---|---|---|
| US-15.1 | As an operator, I want one plain sentence that tells me the site's state. | Top of page, built from data: e.g. "Running on solar + battery — mains failed 13h 35m ago (AC Supply Failure). Generator off. 2 alarms · N values to verify." Changes with the JSON. | 3 | M | 4 |
| US-15.2 | As an operator, I want no raw codes in the main view. | `ONLINE_GREEN`, `Code 8`, field names and rule IDs appear only in Data quality / raw JSON. Every label is plain English. | 2 | M | 4 |
| US-15.3 | As an operator, I want each number to say what it means. | Meaning line under key values: battery −2.1 A "discharging"; rectifier 0 A "expected — no AC input"; bus 49.5 V "3.5 V above the 46 V low threshold"; data missing "gateway reports missing data"; site outage "site is not down". | 3 | M | 4 |
| US-15.4 | As an operator, I want a Mains card. | L1–L3 voltage and current shown as 0 with "agrees with AC Supply Failure"; mains today 0:00 "mains never came"; "8:05 without mains · 14 outages". PMM-offline note kept. | 2 | M | 4 |
| US-15.5 | As an operator, I want a Generator card. | State Off; coolant, oil, phase voltages, generator battery shown as 0 with "0 because the generator is off" (not flagged as faults). | 2 | M | 4 |
| US-15.6 | As an operator, I want meter readings marked stale. | `cp_kwh`, `cp_frequency_pm` shown in the Mains card as **Stale — meter clock reads 1970**. | 1 | S | 4 |
| US-15.7 | As an operator, I want unbelievable values out of the main cards. | Temperatures, fuel temperature, `kw_tenent_module_dci`, battery cell grid and solar input power move to Data quality only. Cards show one line instead (e.g. "Battery cells: not available — BAM offline"). Tenant table lists only modules with data (Tenant 5: 22.0 A, 1.08 kW). | 3 | M | 4 |
| US-15.8 | As an operator, I want the fuel gauge to tell me to verify. | Gauge label "Verify" for 0 / 558 L; raw 20 shown as "sensor raw 20 — disagrees with 0 L". | 1 | S | 4 |
| US-15.9 | As an operator, I want sensor flags shown honestly. | E-fence and vibration 2 show "Reads 1 — meaning undocumented, not in the alarm list"; others "All clear". Listed as an assumption in the note. | 1 | S | 4 |
| US-15.10 | As a reviewer, I want excluded fields removed everywhere. | `rectifier_lock_status`, `rectifier_door_status` (Rule 5), `rectifier_vendor`, `rectifier_state`, `panel_port_array`, `cp_power_factor`, `cp_kvarh_pm`, `ats_kwh`, `rectifier_solar_mode` not in UI or AI summary; unknown legend codes (`IMPGEN`, `OFFLINE`) not flagged. Note's excluded table matches. | 2 | M | 4 |
| US-15.11 | As an operator, I want fewer, clearer warnings. | Header counts "values to verify" (grouped), not 57 raw flags. Operator view uses 3 states: **OK / Verify / No data**; detailed status stays in Data quality. | 3 | S | 4 |
| US-15.12 | As an operator, I want freshness and nodes at a glance. | "Last update 14:22 · 13 min ago"; nodes as 7 lights with "5 of 7 online — PMM, BAM offline". | 1 | S | 4 |
| US-15.13 | As a reviewer, I want proof it's understandable. | 5-question test without the JSON (what powers the site, what's wrong, how long on battery, which numbers to distrust, what to do) answered from the first screen; result in `docs/qa-checklist.md`. | 2 | M | 4 |
| US-15.14 | As a reviewer, I want AI and docs aligned with the changes. | AI summary uses the new fields/exclusions; saved brief regenerated (1 credit); analysis note, QA checklist, demo script updated; tests updated and passing. | 2 | M | 4 |
| US-15.15 | As an operator, I want every section as a clear card. | Page order: status banner → five named telemetry groups (Site and communication; Power source and runtimes; DC bus and solar; Fuel; Active alarms) → AI brief, Data quality, Analytics, raw JSON folded. Every group has a clear heading; cards use a question title, big answer, one meaning line, expandable details, and a state pill (OK / Verify / No data / Attention). No grids of raw cells in the main view. | 3 | M | 4 |
| US-15.16 | As an operator, I want an at-a-glance summary with the next action. | A prominent summary at the top states current power, main problem, and recommended next action in plain language; it updates from the loaded snapshot. | 3 | M | 4 |
| US-15.17 | As an operator, I want answers to be visually dominant over details. | Primary answers use readable size and contrast; supporting sentences are secondary; no critical state or action depends on small text. | 2 | M | 4 |
| US-15.18 | As an operator, I want technical terms translated into plain language. | Node names, rule IDs, and telemetry codes are accompanied by human-readable labels; technical names remain available in Details or tooltips. | 2 | M | 4 |
| US-15.19 | As a reviewer, I want detailed evidence without overwhelming the first screen. | Formulas, raw fields, rule IDs, and diagnostic explanations are placed in expandable Details sections; the first screen remains concise. | 2 | S | 4 |
| US-15.20 | As an operator, I want navigation appropriate for a one-page dashboard. | Remove redundant sidebar section links, or reduce them to a compact optional jump menu; the page remains understandable through natural vertical order and headings. | 1 | S | 4 |

---

### E16 — UX reset and operator workflow

These stories address the usability bugs found after the first compact pass. The goal is a calm triage surface, not a collection of visually equal cards.

| ID | Story | Acceptance criteria | Pts | Pri | Sprint |
|---|---|---|---|---|---|
| US-16.1 | As an operator, I want a triage-first opening view. | The first viewport answers only: site state, what is wrong, what is affected, and what to do next; secondary metrics are below it. | 3 | M | 5 |
| US-16.2 | As an operator, I want five calm group panels instead of many equal cards. | Each required group is one visual panel with a compact summary row and supporting rows; cards are used only for exceptional/high-priority items. | 3 | M | 5 |
| US-16.3 | As an operator, I want the most important problem visually prioritized. | Attention and Verify states are ordered before healthy information; healthy values do not compete with alarms or actions. | 2 | M | 5 |
| US-16.4 | As an operator, I want concise, consistent wording. | Replace question-heavy and diagnostic copy with short labels, plain-language values, and one explanation per issue; no sentence wraps awkwardly in normal desktop width. | 2 | M | 5 |
| US-16.5 | As an operator, I want each fact shown once. | Remove duplicated alarm summary/table content and repeated status explanations; each group has one canonical place for its information. | 2 | M | 5 |
| US-16.6 | As an operator, I want the same hierarchy on desktop and mobile. | At 1440px, 1024px, 768px, and 375px, the order, priority, and action remain clear with no oversized empty cards or horizontal scrolling. | 2 | M | 5 |
| US-16.7 | As a reviewer, I want UX bugs recorded and prevented from returning. | Add a bug-focused QA checklist covering first-viewport comprehension, duplicated information, density, copy clarity, keyboard focus, and responsive layouts. | 2 | S | 5 |
| US-16.8 | As a reviewer, I want the dashboard deployed on Vercel. | `vercel.json` serves the repo root with no build step; `api/brief.js` forwards to n8n; the deployed page renders (no white page) and `/.env`, `config/local.json` return 404. | 2 | M | 5 |
| US-16.9 | As an operator, I want a short AI summary at the top in three groups. | "Problems to act on now", "Readings you can't rely on", "Running normally"; at most 4 items each, "View all" opens the rest; a critical alarm leads the headline. | 3 | M | 5 |
| US-16.10 | As an operator, I want five cards with plain, meaningful titles. | Titles say what the card answers ("Where today's power came from", "How much load solar covers", "Battery health right now", "Fuel left in the tank", "Alarms and offline devices"); one explanation line and a status word per card; no raw field names or codes. | 3 | M | 5 |
| US-16.11 | As an operator, I want charts that read at a glance. | Donut for the power mix, arc gauge for battery and fuel, bars for solar; legend rows aligned on one line at every width; fuel gauge hidden when the fuel reading is untrusted. | 3 | S | 5 |
| US-16.12 | As an operator, I want a details window per card with problems first. | Arrow button opens details: "Needs a look" (tag + reason) before "Readings"; lists show only slots that report a value; tags are plain words (Looks wrong, Sensor offline, Impossible value). | 2 | M | 5 |
| US-16.13 | As a user, I want light and dark themes. | White + orange and black + orange themes from tokens only; toggle in the top bar; choice kept across visits and applied before first paint. | 2 | S | 5 |
| US-16.14 | As a reviewer, I want to see each import go through the pipeline. | Import or paste shows an overlay over the page: read → clean with DQ rules (rules checked / triggered) → analytics → AI agent; the dashboard then appears at once with an announcement of the counts. | 3 | S | 5 |
| US-16.15 | As a reviewer, I want every import to ask the AI again. | Import/paste skips the browser cache and calls the n8n workflow; the server logs whether n8n answered with a usable brief; both reply shapes (`{brief}`, `[{output}]`) are accepted. | 2 | M | 5 |
| US-16.16 | As a reviewer, I want my last import kept after a refresh. | The last valid JSON is saved in localStorage and shown on reload; "Clear saved snapshot" in the Import menu removes it. | 2 | S | 5 |
| US-16.17 | As a reviewer, I want to see Harbor Ridge on first open. | With nothing saved (first visit or after clearing), `data/snapshot.json` loads automatically with a note "Showing Harbor Ridge — HR-104 sample snapshot · Use Import to load your own"; the empty import preview shows only if that file cannot load. | 2 | M | 5 |
| US-16.18 | As an operator, I want every alarm field visible. | The Alarms details window has an "Active alarms" section: name, severity, start and duration on the row; ID, type and status under the name (all 7 parsed fields, US-4.1). | 1 | M | 5 |
| US-16.19 | As an operator, I want a clock that was never set called out by name. | A timestamp flagged by DQ-06 (e.g. power meter clock in 1970) is tagged "Old timestamp" with the reason, shown first in "Needs a look", even when an offline node also flags it. | 1 | M | 5 |
| US-16.20 | As a developer, I want the webhook settings from environment variables. | Local server and `scripts/test-webhook.mjs` read `AI_WEBHOOK_URL`, `AI_WEBHOOK_HEADER`, `AI_WEBHOOK_TOKEN` from `.env` or the environment (same names as Vercel); `.env.example` documents them; no secret in the repo. | 1 | M | 5 |
| US-16.21 | As a reviewer, I want snapshots to test with. | `data/test-snapshots/` holds a healthy and a critical snapshot that import cleanly and change the summary, cards and AI brief. | 1 | S | 5 |
| US-16.22 | As an operator, I want the AI brief written in plain words. | Prompt rules: no field names or codes, durations as "8h 05m", charging/discharging instead of negative amps, ≤ 1 decimal for %, ≤ 20 words and ≤ 4 items per group. | 1 | S | 5 |
| US-16.23 | As a reviewer, I want the pipeline animation on every load, not only on import. | The Harbor Ridge sample and a saved snapshot open through the same read → clean → analytics → AI overlay (kicker says which), then the dashboard appears at once with a summary toast; start-up reuses this browser's earlier AI answer, imports always ask n8n. | 2 | S | 5 |
| US-16.24 | As an operator, I want problems shown even when the AI leaves them out. | If the n8n brief returns an empty "Problems to act on now" or "Readings you can't rely on" while the automatic checks found items, those items are shown there with a note that the AI left the group empty. | 2 | M | 5 |
| US-16.25 | As an operator, I want an AI brief that always covers the alarms and bad readings. | Each answer is checked with the coverage check (every alarm named, ≥ 2 untrusted values); a failing answer or a gateway 502 is retried once; only answers that pass are cached, and a cached answer that fails is ignored; prompt says the problem groups must not be empty when alarms or non-ok readings exist; workflow temperature 0. | 2 | M | 5 |
| US-16.26 | As an operator, I want every visit to ask the AI for a fresh brief. | Opening the page (sample or saved snapshot) calls n8n like an import; the browser's last good brief for the same snapshot is used only when n8n fails, then the saved sample brief, then the automatic checks. | 1 | M | 5 |

### UX bug log

| ID | Bug | Severity | Status | Resolution target |
|---|---|---|---|---|
| BUG-16.1 | The page is visually fragmented into too many equally weighted cards. | High | Fixed in Option A | US-16.2 |
| BUG-16.2 | Cards are oversized relative to the amount of information they contain. | High | Fixed in Option A | US-16.2, US-16.6 |
| BUG-16.3 | The first screen does not establish a clear operator triage sequence. | High | Fixed in Option A | US-16.1, US-16.3 |
| BUG-16.4 | Long question-style headings and diagnostic sentences are difficult to scan. | High | Fixed in Option A | US-16.4 |
| BUG-16.5 | Alarm information appears both as a summary card and as a full table. | Medium | Fixed in Option A | US-16.5 |
| BUG-16.6 | Healthy cards visually compete with active alarms and Verify states. | High | In progress | US-16.3 |
| BUG-16.7 | The current layout has not been proven at all required desktop and mobile widths. | Medium | Open | US-16.6, US-16.7 |
| BUG-16.8 | Import dropdown opened behind the sections below it. | Medium | Fixed | US-16.13 |
| BUG-16.9 | Importing a JSON did not call n8n (a cached answer was reused). | High | Fixed | US-16.15 |
| BUG-16.10 | Vercel deployment showed a white page (only `public/` was served). | High | Fixed | US-16.8 |
| BUG-16.11 | Power legend times wrapped onto two lines on narrower screens. | Medium | Fixed | US-16.11 |
| BUG-16.12 | A first-time reviewer saw an empty page instead of Harbor Ridge. | High | Fixed | US-16.17 |
| BUG-16.13 | A new snapshot (3 alarms, offline devices) got an AI brief with empty problem groups, so the page said "Nothing to report". | High | Fixed | US-16.24 |
| BUG-16.14 | The loading animation ran only on import, not on the default or saved snapshot. | Low | Fixed | US-16.23 |
| BUG-16.17 | Opening the page reused the browser's saved brief, so n8n was not called on repeat visits. | Medium | Fixed | US-16.26 |
| BUG-16.15 | n8n occasionally returned empty problem lists, and that answer was cached and shown again on every load. | High | Fixed | US-16.25 |
| BUG-16.16 | n8n Cloud intermittently answers "502 Bad gateway" (seen 4 times in 12 calls on 12 Dec). | Medium | Mitigated (one retry); root cause on the n8n instance | US-16.25 |

**UX direction:** redesign the surface around priority and decisions: one strong site-status strip, one action/impact block, five compact group panels, and deeper evidence behind progressive disclosure. Do not add more cards to solve this problem.

---

## 7. Sprint backlog

### Sprint 1 — Repo, load, clean, render (46 pts)
**Goal:** the repo is set up and the reviewer can open the page and see Harbor Ridge in five groups with parsed alarms.

US-13.1, US-13.2, US-13.3, US-14.1, US-14.2, US-1.1, US-1.2, US-1.3, US-2.1, US-3.1, US-3.2, US-3.3, US-3.4, US-3.9, US-3.10, US-4.1, US-4.2, US-4.3, US-4.4, US-4.5, US-5.1, US-5.2, US-5.3, US-5.4, US-5.5, US-5.6, US-5.8

**Review demo:** open dashboard → KPI row → five groups → alarms table with 2 rows. Merge `sprint-1` into `main`.

### Sprint 2 — Rules, analytics, data quality, n8n skeleton (44 pts)
**Goal:** every bad value is flagged with a reason; analytics and data-quality list are complete; new JSON can be loaded; the n8n agent answers a test request.

US-2.2, US-2.3, US-2.4, US-2.5, US-2.6, US-3.5, US-3.6, US-3.7, US-3.8, US-3.11, US-5.7, US-6.1, US-6.2, US-6.3, US-6.4, US-6.5, US-6.6, US-6.7, US-7.1, US-7.2, US-7.3, US-9.2, US-12.1, US-12.2, US-12.3, US-14.3

**Review demo:** analytics cards with formulas → data-quality list → load a modified JSON → n8n test call returns a draft brief. Merge `sprint-2` into `main`.

### Sprint 3 — AI brief, hardening, delivery (39 pts)
**Goal:** n8n agent complete and exported, AI brief on the page, secure, verified, documented, repo ready for handover.

US-5.9, US-5.10, US-8.1, US-8.2, US-8.4, US-8.5, US-8.6, US-8.7, US-12.4, US-12.5, US-12.6, US-12.7, US-12.8, US-9.1, US-9.3, US-10.1, US-10.2, US-10.3, US-11.1, US-11.2, US-11.3, US-13.4, US-13.5, US-13.6, US-14.4

**Review demo:** full walkthrough → AI brief from n8n → coverage check passes → secrets check passes. Merge `sprint-3` into `main`; hand the repo to the owner to push.

### Sprint 4 — Operator clarity and field alignment (31 pts)
**Goal:** a person who has never seen the JSON understands the site from the first screen; every field shown, hidden or excluded exactly as the field map says.

US-15.1 … US-15.15

**Review demo:** 5-question test passes; field map ticked group by group; excluded fields absent from UI and AI summary.

### Sprint 5 — Redesign, import pipeline and deployment (52 pts)
**Goal:** a reviewer opens the deployed link, sees Harbor Ridge at once, reads a plain AI summary, checks every number in the details windows, and can import other snapshots through a visible pipeline.

US-16.1 … US-16.26

**Review demo:** open the Vercel link → Harbor Ridge with AI summary → card details (alarm IDs, "Old timestamp") → import a test snapshot → pipeline overlay → new summary; refresh keeps it; clear returns to Harbor Ridge.

---

## 8. Traceability — brief → stories

| Brief requirement | Stories |
|---|---|
| One page that loads this JSON | US-2.1 |
| Five groups: site & comm, power & runtimes, DC bus & solar, fuel, active alarms | US-5.2, US-5.3, US-5.4, US-5.5, US-5.6 |
| Do not dump the raw object as the main view | US-5.10, DoD |
| Generator share of the day | US-6.1 |
| Battery runtime today | US-6.2 |
| Fuel volume versus tank capacity | US-6.3 |
| Solar strings communicating versus installed | US-6.4 |
| Data-quality list (impossible values, `--`, `N/A`, stale meter time) | US-3.2, US-3.5, US-3.6, US-7.1, US-16.12, US-16.19 |
| Send cleaned snapshot to an LLM or n8n agent | US-8.1, US-12.2, US-12.3, US-12.6 |
| Brief: healthy, needs attention, values not to trust | US-8.4, US-12.4 |
| Keep the prompt in the repo | US-8.2, US-12.3, US-13.4 |
| n8n agent reproducible by the reviewer | US-12.7 |
| Repo is clean, traceable and has no secrets | US-13.1, US-13.3, US-13.5, US-13.6 |
| Treat the file as the API response; live feed same shape | US-2.1, US-2.2, US-2.3 |
| Do not hardcode conclusions that ignore the JSON | US-3.1, US-8.2, US-10.2 |
| Strip presentation junk / HTML / empty markup | US-3.9, US-4.2 |
| Parse alarms: id, type, start, duration, severity, threshold, status | US-4.1, US-4.3, US-16.18 |
| Flag bad measurements instead of charting them | US-3.5, US-3.7, US-5.7, US-6.7 |
| Fuel temp −33.3 °C, tenant kW ≈ −9807, meter 1970, battery cells 0, BAM offline | US-3.5, US-3.6, US-3.7, US-7.1, US-10.1 |
| `power_sources` only as code legend | US-3.10 |
| No production URLs, gateway addresses or lock keys in UI or prompt | US-3.9, US-9.1 |
| Site name stays "Harbor Ridge — HR-104" | US-5.1 |
| Day 1: load JSON, five groups, alarm list | Sprint 1 |
| Day 2: analytics panel and data-quality list | Sprint 2 |
| Day 3: AI brief mentions AC failure, slave SIM, solar-battery, ≥ 2 untrusted values | US-8.7, US-16.24, US-16.25, Sprint 3 |
| Short demo of the numbers against the JSON | US-10.1, US-11.3 |
| Reviewer sees Harbor Ridge without reading the JSON | US-5.1…5.8, US-10.1, US-16.17 |
| One-page note: assumptions, formulas, excluded fields | US-11.1 |
| Single snapshot; say when a trend cannot be computed | US-6.6 |
| Owner's request: match the reference design's colours and styling | US-14.1, US-14.2, US-14.3, US-14.4 |
| Owner's field map and "understand without the JSON" | US-15.1 … US-15.15 |
| Owner's redesign, themes, import pipeline and deployment | US-16.1 … US-16.26 |

**Result:** every line of the brief maps to at least one story.

---

## 9. Risks tracked in sprints

| Risk | Watch in | Response |
|---|---|---|
| Rules engine takes longer than planned | Sprint 2 | Drop US-2.6, US-7.3 (Could / Should) first |
| AI model access or cost issue | Sprint 2 | Swap the model in the n8n credential / LLM node; fallback message keeps the demo working |
| n8n Cloud setup or webhook auth takes longer | Sprint 2 | Started in Sprint 2 so Sprint 3 only finishes it; fallback message keeps the demo working |
| Secret committed by mistake | Every sprint | `.gitignore` from Sprint 1; US-13.5 check before handover |
| Time runs short | Sprint 3 | Drop US-5.10, US-8.6, US-10.3 first; then US-13.2, US-13.3 — no Must story is dropped |
