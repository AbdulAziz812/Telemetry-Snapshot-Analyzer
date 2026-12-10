# Demo script (about 5 minutes)

**Setup:** run `npm start` and open http://localhost:5173.

1. **Overview (30 s):** the header shows "Harbor Ridge — HR-104", DG+Solar, the update time, 57 flagged values and 2 active alarms. The KPI row shows Solar + battery, 23.09%, 6h 13m, 0% fuel (suspicious) and 3 / 3 solar strings.
2. **AI brief (60 s):** three lists: healthy, needs attention, do not trust.
   - The coverage check shows it covers AC Supply Failure, Slave SIM, Solar + battery and at least 2 untrusted values.
   - Point out the "AI-generated" label and "Cached for this snapshot", which means no credit was spent on the reload.
3. **Five groups (60 s):**
   - Site & comms: BAM and PMM offline, data missing while online.
   - Power: battery 6h 13m, generator 1h 52m, grid 0.
   - DC & solar: 49.51 V, tenant −9,807 kW flagged.
   - Fuel: dashed ring, "not trusted", −33.3 °C invalid.
   - Alarms: 2 rows with 13h 35m and 14h 20m.
4. **Numbers against the JSON (60 s):** open **View raw JSON** at the bottom.
   - Generator share: 6720 ÷ (22380 + 6720) = 23.09%. Show the formula and the ✓ cross-check on the Analytics card.
   - Battery runtime: 22380 s = 6h 13m.
5. **Data quality (45 s):** 29 groups, worst first.
   - Show −33.3 °C, −9807 kW, the 1970 meter time ("Also: the clock was never set"), the 16 zero battery cells, the BAM/PMM offline readings, and `--` / `N/A` as No data.
6. **Not hardcoded (45 s):** click **Load new JSON** and paste a changed copy (a new site name, fuel 300 L, an extra Critical alarm).
   - Everything updates, and the AI brief is regenerated for the new data.
   - Then click **Reset to sample**.
7. **Close (15 s):**
   - The rules live in `config/rules.json`, and the prompt in `prompts/operator-brief.txt`.
   - The AI token never reaches the browser.
   - `npm test` and `npm run check:secrets` both pass.
