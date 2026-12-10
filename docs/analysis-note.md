# Analysis note — Harbor Ridge — HR-104

This dashboard works from one telemetry snapshot (`data/snapshot.json`), treated as an API response. Code does all the cleaning and the maths. The AI only writes a summary of the cleaned result.

## Assumptions

- Times are shown exactly as the gateway reports them (`+05`); nothing is converted.
- `power_sources_used` values are seconds today. Text numbers such as `"22380"` are converted to numbers.
- Node status `1` means online and `0` means offline. A reading owned by an offline node is not trusted.
- The DC system is 48 V, so readings outside 40–60 V are treated as impossible. Fuel is in litres.
- `time_diff` is in minutes. An update older than 30 minutes is stale.
- Severity "Minor" is treated as a warning and "Event" as information. Any other severity gets a neutral label.
- `power_sources` is only a code legend. The site's own source is decoded from `power_source`.

## Formulas (each card on the page shows its own formula)

| Metric | Formula | Result |
|---|---|---|
| Tracked time | sum of `power_sources_used` | 22380 + 6720 = 29100 s = **8h 05m** |
| Generator share | GEN ÷ tracked | 6720 ÷ 29100 = **23.09%**, which matches `gen_runtime_today_per`. It is also 7.8% of a full 24 h |
| Battery runtime | `power_sources_used.BATT` | 22380 s = **6h 13m**, which matches `batt_runtime_today` |
| Fuel vs capacity | volume ÷ capacity | 0 ÷ 558 L = **0%**, flagged *suspicious* |
| Solar strings | communicating ÷ installed | **3 / 3** (100%) |
| Alarm duration | `duration_sec` → h:mm | 48900 s = 13h 35m; 51600 s = 14h 20m |

`power_unavailability` "8:05" equals tracked battery + generator time. About 6 h of the day so far is not accounted for by any source. This single snapshot cannot explain the gap, so it is left as is.

## Data-quality rules (`config/rules.json`)

| Rule | Check | Hits in this snapshot |
|---|---|---|
| DQ-01 | `--`, `N/A` or empty → **No data**, never 0 | `tenent_module_dci` (5), `bam2_string4` (4) |
| DQ-02 | Text numbers → numbers | runtimes, solar counts, refill amount |
| DQ-03 | Temperature outside −20…80 °C → invalid; exactly 0 °C on an indoor sensor → suspicious | fuel −33.3 °C; rectifier and battery 0 °C |
| DQ-04 | Power below 0 → invalid | tenant module −9807.06 kW |
| DQ-05 | DC voltage outside 40–60 V → invalid | none |
| DQ-06 | Timestamp before 2000 → stale | meter time 01 Jan 1970 |
| DQ-07 | Update older than 30 min → stale | none (13 min) |
| DQ-08 | Node offline → its readings are untrusted | BAM: battery strings and `bam2_*`; PMM: mains, meter, PF, frequency |
| DQ-09 | All battery cells read 0 while DC > 40 V → invalid | 16 cells at 0 V with a 49.51 V bus |
| DQ-10 | Generator ran but fuel reads 0 → suspicious | volume, usage and consumption all 0 after a 1h 52m run |
| DQ-11 | Current flowing but power reads 0 → suspicious | solar input 11.45 A with 0 kW |
| DQ-12 | Mains at 0 V but frequency or PF still reported → suspicious | 50 Hz and PF 1 (already untrusted through PMM) |
| DQ-13 | Rectifier gives 0 A under load → suspicious, but only when the source needs the rectifier | not raised, because the site runs on solar + battery |
| DQ-14 | Code outside its known set → unknown code | lock 200, door 100; `IMPGEN` and `OFFLINE` are not in the legend |
| DQ-15 | Sensor triggered with no matching alarm → suspicious | e-fence = 1, vibration 2 = 1 |
| DQ-16 | Link shows online but data is reported missing → suspicious | `ONLINE_GREEN` with `data_miss_status` 1 |

A value keeps its worst status, and every other reason is kept too. Flagged values are listed with their reason and are never drawn in charts as if they were real.

## Fields excluded or not interpreted

| Field | Treatment | Reason |
|---|---|---|
| `power_sources` | Used only to decode `power_source` | It is a code legend, as the brief says |
| `rectifier_state` | Not shown | It repeats `rectifier_voltage` (49.51) |
| `panel_port_array` | Not shown | Port metadata, not a site reading |
| `rectifier_lock_status` / `rectifier_door_status` | Shown as "Unknown code" | 200 and 100 have no documented meaning |
| `last_refill_*`, `last_theft_*` | Shown as reported | History records (2024), not live readings |
| URLs, IP or gateway addresses, lock keys, images | Dropped before display and before the AI | Security rule (none are present in this snapshot) |

## AI brief

- **What is sent:** the dashboard builds the cleaned summary in `src/ai/buildSummary.js`. It contains statuses and reasons only, never raw JSON. The summary and the prompt in `prompts/operator-brief.txt` go to the local server, which adds the token and calls the n8n agent (`gpt-4o-mini`).
- **What comes back:** the agent returns three lists: *healthy*, *needs attention* and *do not trust*.
- **Coverage check:** the page confirms the brief mentions every active alarm, the current power source and at least 2 untrusted values. These expectations come from the data, not from fixed text.

## Limits

- This is a single snapshot, so no trends are shown.
- The sensor meanings in DQ-13 and DQ-15 are reasonable guesses and should be confirmed with the site team.
