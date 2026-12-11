# Site Telemetry Dashboard — Harbor Ridge — HR-104

A one-page dashboard for one DG + Solar telemetry snapshot. It has five telemetry groups plus supporting insights:
- **site state** in five groups
- **data analytics**
- a **data-quality list**
- an **AI operator brief** written by an n8n agent

## Run

You need Node 18 or newer. There are no dependencies to install.

```
npm start              # start the local dashboard
npm test               # 37 tests: every rule, alarms, calculations, operator view, AI summary and coverage
npm run check:secrets  # run before every push
```

The dashboard works without the AI.
- Without n8n, the AI panel shows the brief saved in `data/brief.sample.json` for the sample snapshot.
- For any other data, it shows "AI brief unavailable".

## What's on the page

| Section | What it shows |
|---|---|
| Header | Site name and code (from the JSON), classification, **issues to verify**, **active alarms**, **Load new JSON**, **Reset to sample** |
| Status banner | One sentence about the whole site, e.g. "Running on solar + battery — mains failed 13h 35m ago (AC Supply Failure)." |
| Group 1 — Site and communication | Comms, nodes, security sensors, freshness and site state |
| Group 2 — Power source and runtimes | Current source, battery, generator and mains/runtime details |
| Group 3 — DC bus and solar | DC health, load, tenants, solar and battery evidence |
| Group 4 — Fuel | Fuel level, consistency check, usage and history |
| Group 5 — Active alarms | Any number of rows: id, type, start, duration, severity, threshold, status |
| AI operator brief *(folded)* | Healthy / Needs attention / Do not trust, with a coverage check |
| Data quality *(folded)* | Every flagged value with status, reason and rule, worst first |
| Data analytics *(folded)* | 4 metrics with formula, source fields and a cross-check |
| View raw JSON *(folded)* | The payload as received, sensitive fields removed |

Every card has the same parts: a question, a big answer, one line saying what it means, a few supporting rows, and a state shown as **icon + text + colour**: **OK**, **Verify**, **No data** or **Attention**. Data quality keeps the detailed statuses (**Invalid**, **Don't trust**, **Suspicious**, **Stale**, **Unknown code**, **No data**).

## Folder structure

| Folder | What's in it |
|---|---|
| `data/` | `snapshot.json` (the raw snapshot, unchanged) and `brief.sample.json` (a saved AI brief for it) |
| `config/` | `rules.json` (DQ-01…DQ-16 limits and field lists), `labels.json` (labels, units, statuses, severities, sources), `local.example.json` |
| `src/data/` | Pure logic: `load` → `validate` → `clean` + `rules` → `alarms` → `calculate` → `siteView` (status sentence and cards); `issues` groups flagged values |
| `src/ai/` | `buildSummary` (what the AI sees), `getBrief` (call, cache, fallback), `coverage` (checks the brief against the data) |
| `src/ui/` | One renderer per section; all text set with `textContent` |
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
- **Fails safely.** A malformed field shows "No data". A bad file is rejected and the old data stays. An AI failure only affects the AI panel.

## AI agent (n8n Cloud)

```
Webhook (Header Auth) → Validate request → Is valid?
  yes → Operator brief agent (gpt-4o-mini + structured output, 1 retry) → 200 {brief}
        agent error → 502
  no  → 400 {error}
```

- The browser sends `{prompt, summary}` to `/api/brief`.
- The server checks that the prompt matches `prompts/operator-brief.txt` exactly. It then adds the token from server-side configuration and calls n8n.
- **The token never reaches the browser or the repo.**
- Briefs are cached per snapshot in the browser, keyed by a hash of the prompt and the summary. **Regenerate** forces a new call, which uses one credit.

**Setup (done once by the owner):**

1. In n8n Cloud, import the workflow: **Workflows → Import from file** → `n8n/workflow.json`.
2. **Chat model** node: choose a credential. n8n's free OpenAI credits work, or add your own OpenAI key.
3. **Webhook** node: set Header Auth with Name `X-Brief-Token` and a long random string as the Value.
4. Save the workflow, set it to **Active**, and copy the **Production URL**.
5. For local use, copy `config/local.example.json` to `config/local.json`, then fill in `aiWebhookUrl` and `aiWebhookToken`.
6. Run `node scripts/test-webhook.mjs`. You should see `HTTP 200` and a brief.

## Vercel deployment

The repository includes `vercel.json` and `api/brief.js`, so the dashboard can deploy without running the local server. Add these server-only environment variables in the Vercel project:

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

**Repository handover:**

1. Run `npm run check:secrets`. It must pass.
2. Push the reviewed `main` branch:
   ```
   git push -u origin main
   ```
3. Under **Settings → Collaborators**, invite the reviewers.
