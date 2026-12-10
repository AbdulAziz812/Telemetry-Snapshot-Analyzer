# Demo script (about 5 minutes)

**Setup:** run `npm start` and open http://localhost:5173.

1. **Read the top of the page (30 s).** The banner says it in one sentence: "Running on solar + battery — mains failed 13h 35m ago (AC Supply Failure)." Under it: generator off · 2 active alarms · 10 issues to verify · updated 14:22, 13 min ago.
2. **Headline cards (45 s).** Each card asks a question and answers it:
   - What powers the site? **Solar + battery**, mains is down.
   - Is the battery holding? **Discharging**, −2.1 A, 6h 13m on battery today.
   - How much fuel is left? **0 / 558 L**, marked Verify: the sensor's raw value (20) disagrees.
   - Any active alarms? **2 active**: AC Supply Failure and Slave SIM Active.
3. **Detail cards (60 s).**
   - Mains is **Down**, which agrees with the alarm. It shows "mains never came" and 8h 05m without mains over 14 outages. The meter is stale (clock reads 1970).
   - Generator is **Off**, and its 0 readings are explained.
   - Solar is producing 1.09 kW, with 3 of 3 strings communicating.
   - The DC bus is 49.51 V, 3.5 V above the 46 V limit. The rectifier's 0 A is expected because there is no AC input. Tenant 5 draws 22 A.
   - Comms shows 5 of 7 nodes online, with PMM and BAM offline.
   - Sensors: e-fence and vibration 2 read 1, and their meaning is undocumented.
4. **Alarms table (15 s).** Two rows with all 7 columns.
5. **Open "Data quality" (45 s).** It lists 10 issues to verify, then every flagged value with its reason and rule: −33.3 °C, −9807 kW, the 1970 meter clock, 16 battery cells at 0 V, everything behind the offline PMM and BAM, and `--` / `N/A` as No data.
6. **Open "AI operator brief" (45 s).** Three lists. The coverage check confirms it names both alarms, the power source and at least 2 untrusted values. The label says "Cached for this snapshot", so the reload cost no credit.
7. **Open "Data analytics" (30 s).** Generator share = 6720 ÷ 29100 = 23.09%, which matches the reported value. Battery runtime = 22380 s = 6h 13m. Open "View raw JSON" to compare.
8. **Not hardcoded (30 s).** Click **Load new JSON** and paste `tests/fixtures/modified-snapshot.json`. The banner now says "Running on generator — mains is down". The Generator card shows Verify because the source says generator but the generator reports off. Fuel shows 300 / 558 L, and the AI brief regenerates for the new data. Then click **Reset to sample**.
9. **Close (15 s).** The rules live in `config/rules.json` and the prompt in `prompts/operator-brief.txt`. The token never reaches the browser. `npm test` (37) and `npm run check:secrets` both pass.
