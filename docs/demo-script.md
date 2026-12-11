# Demo script (about 5 minutes)

**Setup:** open `https://telemetry-snapshot-analyzer.vercel.app/` (or run `npm start` and open the local dashboard). If the page opens on another site, choose Import → Clear saved snapshot to return to Harbor Ridge.

1. **Opening (30 s).** The pipeline overlay runs: reading the snapshot → cleaning with the 16 data rules → calculating analytics → AI agent writing the summary. Then the whole dashboard appears at once, with a toast that counts what needs action.
2. **Summary (45 s).** The headline says "Mains power has been down for 13 hours 35 minutes." Three groups follow:
   - *Problems to act on now*: AC Supply Failure (Minor, 13h 35m), Slave SIM Active (Event, 14h 20m), fuel reading 0 L although the generator ran 1h 52m, power meter and battery monitor offline.
   - *Readings you can't rely on*: tenant power −9807 kW, fuel temperature −33.3 °C, 16 battery cells at 0 V, everything behind the offline power meter.
   - *Running normally*: solar and battery carry the site, 1.09 kW from 3 of 3 strings.
3. **Cards (60 s).**
   - *Where today's power came from*: 77% battery (6h 13m), 23% generator (1h 52m), mains 0%.
   - *How much load solar covers*: ~84% (22 A of 26.2 A), marked as an estimate.
   - *Battery health right now*: 49.51 V against the 46 V cut-off, discharging at 2.11 A.
   - *Fuel left in the tank*: Unknown; the reading is not trusted, so no gauge is drawn.
   - *Alarms and offline devices*: 2 alarms; 5 of 7 devices online.
4. **Check the numbers (60 s).** Open the arrow on the power card: "Needs a look" lists the power meter clock (01 January 1970, *Old timestamp*) and the offline meter readings, each with its reason. Open the alarms card: "Active alarms" shows every alarm field (ID, type, status, severity, start, duration). Compare with `data/snapshot.json`.
5. **Not hardcoded (60 s).** Import → Import file → `data/test-snapshots/desert-ridge-critical.json` (or Paste JSON). The overlay runs again and calls n8n fresh; the title, cards and summary change to the new site. Refresh the page: the imported site stays. Import → Clear saved snapshot returns to Harbor Ridge.
6. **AI safeguards (30 s).** Every AI answer must name every alarm and at least 2 untrusted readings; otherwise it is asked once more, and it is never cached. If n8n is down, the overlay stops after at most 40 s and the automatic checks are shown with a note.
7. **Close (15 s).** Rules live in `config/rules.json`, the prompt in `prompts/operator-brief.txt`. The webhook token stays in environment variables and never reaches the browser. Toggle the light/dark theme. `npm test` (50) and `npm run check:secrets` both pass.
