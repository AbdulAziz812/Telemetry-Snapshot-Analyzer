# Analysis note — Harbor Ridge — HR-104

The dashboard reads one telemetry snapshot as an API response (`data/snapshot.json` by default; any snapshot of the same shape can be imported). Code does all cleaning and maths; the AI only summarises the cleaned result.

## Assumptions

- Times are shown as the gateway reports them (`+05`). `power_sources_used` is seconds today; text numbers become numbers.
- Node status `1` = online, `0` = offline; readings owned by an offline node are not trusted.
- The DC system is 48 V (40–60 V possible); fuel is in litres; `time_diff` is minutes (older than 30 = stale).
- "Minor" = warning, "Event" = information, other severities neutral. `power_sources` is only a code legend.
- Mains at 0 V agrees with the AC Supply Failure alarm, but is unconfirmed because the power meter is offline.
- Generator readings of 0 while it is off are expected. E-fence and vibration 2 read 1 with no matching alarm; their meaning is undocumented.

## Formulas

| Metric | Formula | Result |
|---|---|---|
| Power mix | each source ÷ tracked time (22380 + 6720 = 29100 s = 8h 05m) | battery **77%** (6h 13m), generator **23%** (23.09%, matches `gen_runtime_today_per`), mains **0%** |
| Solar share | solar current ÷ load current | 22.034 ÷ 26.223 ≈ **84%** (labelled an estimate) |
| Battery | bank voltage vs `bb_threshold` | 49.51 V vs 46 V; discharging at 2.11 A |
| Fuel | volume ÷ capacity | 0 ÷ 558 L, flagged by DQ-10 → shown as **Unknown** |
| Solar strings / devices | communicating ÷ installed; nodes online | **3 / 3**; **5 of 7** (PMM, BAM offline) |
| Alarm duration | `duration_sec` → h:mm | 13h 35m; 14h 20m |

## Data-quality rules (`config/rules.json`)

DQ-01 `--`/`N/A` → No data · DQ-02 text → numbers · DQ-03 temperature outside −20…80 °C (fuel −33.3 °C) · DQ-04 negative power (tenant −9807 kW) · DQ-05 DC outside 40–60 V · DQ-06 timestamp before 2000 (meter clock 1970, "Old timestamp") · DQ-07 update older than 30 min · DQ-08 offline node → untrusted (PMM, BAM) · DQ-09 all cells 0 V on a live bus · DQ-10 generator ran but fuel 0 · DQ-11 current with 0 power · DQ-12 mains 0 V with frequency · DQ-13 rectifier 0 A when it should supply · DQ-14 unknown codes · DQ-15 triggered sensor with no alarm · DQ-16 online but data missing.
Flagged values keep their worst status and reason, are tagged in plain words (Looks wrong, Sensor offline, Impossible value, Old timestamp, No data) and are never charted as real.

## Fields excluded

`power_sources` (legend only) · `rectifier_state`, `rectifier_vendor` (duplicates) · `panel_port_array`, `rectifier_solar_mode`, lock and door status codes (undocumented or security-related) · `cp_power_factor`, `cp_kvarh_pm`, `ats_kwh` (meaningless with no mains and a stale meter) · URLs, addresses, keys, images (dropped before display and before the AI). Impossible readings appear only as flagged items; refill and theft history is shown as reported.

## AI brief

The cleaned summary (statuses and reasons, never raw JSON) and `prompts/operator-brief.txt` go to `/api/brief`, which adds the token from environment variables and calls the n8n agent (`gpt-4o-mini`). It returns *healthy*, *needs attention* and *do not trust*. Each answer must name every alarm, the power source and at least 2 untrusted values; otherwise it is retried once and never cached. Every visit and import calls n8n; if it fails, the browser's last good brief for that snapshot is shown, else the saved sample brief, else the automatic checks.

## Limits

One snapshot, so no trends. DQ-13 and DQ-15 meanings should be confirmed with the site team. AI wording varies between runs, and n8n Cloud sometimes returns 502 (retried once).
