# QA checklist (US-10.1 … US-10.3)

## US-10.1 — Every number on screen against the JSON

Since the redesign (E16) the values below sit in the five cards and their details windows rather than a banner and group panels. The current card values are checked here first:

| Card / window | Shown | Source field(s) | JSON value | ✓ |
|---|---|---|---|---|
| Power mix | Battery 77% · 6h 13m, Generator 23% · 1h 52m, Mains 0% | `power_sources_used` | 22380, 6720, 0 of 29100 s | ✓ |
| Solar share | ~84% of load from solar | `rectifier_solar_current` ÷ `rectifier_load_i` | 22.034 ÷ 26.223 | ✓ |
| Battery | 49.51 V against the 46 V cut-off; discharging at 2.11 A | `battery_bank_voltage`, `bb_threshold`, `rectifier_battery_i` | 49.51, 46, −2.108 | ✓ |
| Fuel | Unknown (no trusted level); no gauge | `fuel_stats.volume` + DQ-10 | 0 L after a 1h 52m generator run | ✓ |
| Alarms details | AC Supply Failure: ID 89832652 · Type RIM · Status Needs Attention · Minor · since 09 Dec 2026, 00:40 · 13h 35m | `alarms[0]` | all 7 fields | ✓ |
| Power details | Power meter clock 01 January 1970 \| 05:00 AM — Old timestamp | `meter_update_time_formated` (DQ-06) | 1970 | ✓ |
| Devices | 5 of 7 online; PMM, BAM offline | `node_*_status`, `snmp_status` | 0 for PMM, BAM | ✓ |

Earlier layout (Sprints 1–4):

| On screen | Shown | Source field(s) | JSON value | ✓ |
|---|---|---|---|---|
| Title | Harbor Ridge — HR-104 | `site_name`, `site_code` | "Harbor Ridge", "HR-104" | ✓ |
| Subtitle | DG+Solar · Vertiv · Vision · 09 December 2026 \| 02:22 PM | `site_classification`, `site_rectifier_brand`, `site_battery_brand`, `update_time` | same | ✓ |
| Power now | Solar + battery | `power_source` + legend | "SOLAR BATTERY" → 8 | ✓ |
| Status banner | Mains failed 13h 35m ago (AC Supply Failure) | `alarms[0].duration_sec`, `threshold` | 48900 s | ✓ |
| DC bus margin | 3.5 V above the 46 V low limit | `dc_voltage` − `bb_threshold` | 49.51 − 46 | ✓ |
| Nodes | 5 of 7 online; PMM, BAM offline | `node_*_status`, `snmp_status` | 0 for PMM, BAM | ✓ |
| Fuel raw | 20 — disagrees with 0 L | `fuel_stats.raw`, `.volume` | 20, 0 | ✓ |
| Issues to verify | 10 (from 49 flagged values) | grouped by cause | — | ✓ |
| Generator share | 23.09% | `power_sources_used.GEN` ÷ sum | 6720 ÷ 29100; reported 23.09 | ✓ |
| Battery runtime | 6h 13m | `power_sources_used.BATT` | "22380"; reported "6:13" | ✓ |
| Generator runtime | 1h 52m | `power_sources_used.GEN` | "6720"; reported "1:52" | ✓ |
| Grid runtime | 0h 00m | `power_sources_used.MP` | 0 | ✓ |
| Outages today | 14 | `no_outages` | "14" | ✓ |
| Fuel | 0 / 558 L (Verify) | `fuel_stats.volume`, `.capacity` | 0, 558 | ✓ |
| Solar strings | 3 / 3 | `rectifier_solar_communicating`, `_installed` | "3", "3" | ✓ |
| DC bus voltage | 49.51 V | `dc_voltage` | 49.51 | ✓ |
| Load / battery current | 26.2 A / −2.1 A | `rectifier_load_i`, `rectifier_battery_i` | 26.223, −2.108 | ✓ |
| Solar output | 22 A · 1.09 kW | `rectifier_solar_current`, `_power` | 22.034, 1.094 | ✓ |
| DU currents | 24.51 / 0.02 / 0.76 A | `du1…3_total_current` | 24.514, 0.019, 0.764 | ✓ |
| Fuel temperature | −33.3 °C (invalid) | `fuel_temperature` | −33.3 | ✓ |
| Tenant M5 | 22.03 A · −9,807 kW (invalid) · 1.081 kW | index 4 of the tenant arrays | 22.034, −9807.06, 1.081 | ✓ |
| Alarm 1 | 89832652 · RIM · 09 Dec 2026, 00:40 · 13h 35m · Minor · AC Supply Failure | `alarms[0]` | 48900 s | ✓ |
| Alarm 2 | 89813434 · RIM · 09 Dec 2026, 00:00 · 14h 20m · Event · Slave SIM Active | `alarms[1]` | 51600 s | ✓ |
| Nodes | BAM and PMM offline; the other 5 online | `node_*_status`, `snmp_status` | 0 / 1 | ✓ |

The numbers in the KPI and analytics rows are also checked automatically in `tests/rules.test.js` ("Calculations match the payload").

## US-10.2 — Nothing hardcoded (tested with modified JSON)

| Case | How | Result |
|---|---|---|
| Different site, more alarms, new severity, HTML in text, image URL | Import → Paste JSON | Title "Blue Lake — BL-220"; 4 alarm rows; "Smoke detected" with tags stripped; "Mystery" severity shown neutral; image URL dropped and listed | 
| Fuel fixed (24 °C, 300 L) | Same | Fuel 54%, no fuel flags |
| Missing field | `tests`: `dc_voltage` deleted | Shown as "No data" |
| All-good values | `tests`: nodes online, valid temperatures and cells | 0 invalid values |
| Zero alarms | `tests`: `parseAlarms([])` | "No active alarms" |
| Wrong shape / broken JSON / `{}` | Import → Paste JSON | Rejected with a message (old data stays) / empty state |
| Each DQ rule on and off, overview cards and details, AI summary, coverage, retry | `npm test` | 50 tests pass |
| Live AI on changed data | `tests/fixtures/modified-snapshot.json` via `test-webhook.mjs` and Import | Brief names High Temperature, Door Open and Generator; coverage passes (US-12.8) |
| Live AI on a brand-new snapshot (12 Dec 2026) | Pine Valley — PV-207 pasted on the Vercel site | HTTP 200; brief names Generator Running, Battery Low Voltage, Door Open and 4 untrusted readings; coverage passes (US-16.25) |
| AI answer that misses alarms | `tests/ai.test.js` (mocked n8n) | Retried once; never cached; empty groups filled from the automatic checks |

## US-10.3 — Browsers

| Browser | Result |
|---|---|
| Chromium (desktop app browser pane): 1440 px, 1180 px, 800 px and 375 px mobile, light and dark | ✓ no console errors, no sideways scrolling |
| Chrome / Edge | Same Chromium engine, expected identical; open the local dashboard to confirm |
| Firefox | Not tested yet; the code uses only standard APIs (`fetch`, `<dialog>`, `crypto.subtle`, CSS grid) |

## US-15.13 — Understandable without the JSON (first screen, 1440 × 900)

Each question is answered from the screen as it first loads, with no scrolling and no JSON.

| Question | Answer on screen | Where | Result |
|---|---|---|---|
| What powers the site? | Solar + battery; mains is down | Banner, first card | ✓ |
| What is wrong? | Mains failed 13h 35m ago; 2 alarms; fuel reading doesn't add up | Banner, Alarms card, Fuel card, Mains card | ✓ |
| How long has it run on battery? | 6h 13m today, discharging at −2.1 A | Battery card | ✓ |
| Which numbers should I not trust? | Fuel 0 L, mains phase readings, meter (stale); the full list of 10 issues is one click away | Verify marks on cards, header "10 issues to verify" | ✓ (partly on screen) |
| What should I do? | "Check the tank"; mains is down, running on battery | Fuel card, banner | Partly: step-by-step actions are in the AI brief (Needs attention), which is folded |
