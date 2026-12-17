# Site Telemetry Dashboard — Harbor Ridge — HR-104

A one-page dashboard for a DG + Solar telemetry snapshot. It opens on Harbor Ridge — HR-104, and any snapshot of the same shape can be imported.
- an **AI summary** written by an n8n agent: problems to act on, readings you can't rely on, what is running normally
- five **analytics cards**: power mix, solar share, battery, fuel, alarms and devices
- **details windows** with every reading, flagged ones first with their reason

**Live:** https://telemetry-snapshot-analyzer.vercel.app/

## Run

You need Node 18 or newer. There are no dependencies to install.

```
npm start              # start the local dashboard
npm test               # 51 tests: every rule, alarms, calculations, overview, AI replies, coverage and retry
npm run check:secrets  # run before every push
```

The dashboard works without the AI.
- Without n8n, the summary shows the brief saved in `data/brief.sample.json` for the sample snapshot.
- For any other data, it shows the automatic checks with the note "AI summary unavailable, showing automatic checks".

## What's on the page

| Part | What it shows |
|---|---|
| Top bar | Site name and code (from the JSON), light/dark toggle, **Import** menu: Import file, Paste JSON, Clear saved snapshot |
| Summary | One headline (a critical alarm leads), then three groups: **Problems to act on now**, **Readings you can't rely on**, **Running normally** (4 items each, "View all" for the rest) |
| Where today's power came from | Donut of battery / generator / mains time today, current source, outages |
| How much load solar covers | Solar current against load current (an estimate), solar strings, DC voltage |
| Battery health right now | Bank voltage against the cut-off, charging or discharging, time on battery |
| Fuel left in the tank | Litres against capacity, or "Unknown" when the reading is not trusted |
| Alarms and offline devices | Active alarms and which devices are online |
| Details window (arrow on each card) | "Active alarms" (all 7 fields), "Needs a look" (tag + reason: Looks wrong, Sensor offline, Impossible value, Old timestamp, No data), then "Readings" |

Loading a snapshot (the sample, the saved one, or an import) shows a pipeline overlay: read → clean with the data rules → analytics → AI agent; then the dashboard appears at once. The last import is kept in the browser and shown after a refresh.

## Folder structure

| Folder | What's in it |
|---|---|
| `data/` | `snapshot.json` (the raw snapshot, unchanged), `brief.sample.json` (a saved AI brief for it), `test-snapshots/` (a healthy and a critical site to import) |
| `config/` | `rules.json` (DQ-01…DQ-16 limits and field lists), `labels.json` (labels, units, statuses, severities, sources) |
| `src/data/` | Pure logic: `load` → `validate` → `clean` + `rules` → `alarms` → `calculate` → `siteView` (status sentence and cards); `issues` groups flagged values |
| `src/ai/` | `buildSummary` (what the AI sees), `getBrief` (call, cache, fallback), `coverage` (checks the brief against the data) |
| `src/ui/` | `overview.js` (summary, cards, charts, details), `pipeline.js` (loading overlay), `loadDialog.js` (import), `themeInit.js`, `icons.js`, `dom.js`; all text set with `textContent` |
| `src/main.js` | Wires everything together |
| `public/` | `index.html`; `styles/tokens.css` holds every colour from the reference design, `styles.css` the components |
| `prompts/` | `operator-brief.txt`, the only copy of the agent's prompt |
| `n8n/` | `workflow.json`, the agent, exported **without credentials** |
| `scripts/` | `serve.mjs` (local server), `check-secrets.mjs`, `test-webhook.mjs` |
| `api/` | Vercel serverless endpoint for `/api/brief`; webhook credentials stay server-side |
| `tests/` | `node:test` suites |
| `docs/` | BRD, Scrum plan, **analysis note**, QA checklist, demo script, design reference and tokens |

## Architecture

```
snapshot.json ─► load ─► validate ─► clean (rules.json) ─► alarms ─► calculate ─► UI
                                                   │
                                                   └► buildSummary ─► POST /api/brief (server adds token)
                                                                      ─► n8n agent ─► brief ─► coverage check ─► UI
```

- **Code cleans, the AI only writes.** All cleaning and maths happen in `src/data/`. The AI receives statuses and reasons, never raw JSON.
- **Config-driven.** Rules and labels live in `config/`, so no conclusions are hardcoded. A different JSON of the same shape updates everything.
- **Live feed ready.** Only `src/data/load.js` changes when the live feed replaces the snapshot.
- **Fails safely.** A malformed field shows "No data". A bad file is rejected and the old data stays. An AI failure only affects the summary, and the loading overlay waits at most 40 s.

## AI agent (n8n Cloud)

```
Webhook (Header Auth) → Validate request → Is valid?
  yes → Operator brief agent (gpt-4o-mini, temperature 0, structured output, 1 retry) → 200 {brief}
        agent error → 502
  no  → 400 {error}
```

- The browser sends `{prompt, summary}` to `/api/brief`.
- The server checks that the prompt matches `prompts/operator-brief.txt` exactly. It then adds the token from server-side configuration and calls n8n.
- **The token never reaches the browser or the repo.**
- Every answer goes through the coverage check (every alarm named, power source, at least 2 untrusted values). A failing answer or an n8n 502 is retried once.
- Only answers that pass are cached in the browser, keyed by a hash of the prompt and the summary. Every load calls n8n again (opening the page and every import); the cached answer is used only if n8n fails.
- If a problem group is still empty, it is filled from the automatic checks and labelled on the page.

**Setup (done once by the owner):**

1. In n8n Cloud, import the workflow: **Workflows → Import from file** → `n8n/workflow.json`.
2. **Chat model** node: choose a credential. n8n's free OpenAI credits work, or add your own OpenAI key.
3. **Webhook** node: set Header Auth with Name `X-Brief-Token` and a long random string as the Value.
4. Save the workflow, set it to **Active**, and copy the **Production URL**.
5. For local use, copy `.env.example` to `.env`, then fill in `AI_WEBHOOK_URL` and `AI_WEBHOOK_TOKEN` (the same variables Vercel uses).
6. Run `node scripts/test-webhook.mjs`. You should see `HTTP 200` and a brief.

## Vercel deployment

The repository includes `vercel.json` and `api/brief.js`, so the dashboard deploys without a build step; every push to `main` deploys to https://telemetry-snapshot-analyzer.vercel.app/. `vercel.json` serves the project root and `.vercelignore` keeps `.env`, `config/local.json`, tests, docs, prototypes and scripts out of the deployment. Add these server-only environment variables in the Vercel project:

```text
AI_WEBHOOK_URL
AI_WEBHOOK_HEADER
AI_WEBHOOK_TOKEN
```

Use the values from the private `.env` file or the n8n webhook configuration. Never commit `.env` or `config/local.json`; both are excluded from the deployment source and repository.

## Repository and handover

- **Branches:** `main` holds the reviewed work. Each sprint was built on its own branch (`sprint-1`, `sprint-2`, `sprint-3`) and merged into `main` at review.
- **Commits:** every commit message starts with its story ID, for example `US-4.1: …`.
- **Never committed:** `.env`, `config/local.json` and credentials. They are git-ignored, and `npm run check:secrets` scans the files and the full history.

**Repository:** `https://github.com/AbdulAziz812/Telemetry-Snapshot-Analyzer` (`main`). Run `npm run check:secrets` before every push; it must pass.
