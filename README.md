# Site Telemetry Dashboard — Harbor Ridge — HR-104

A one-page dashboard for one DG + Solar telemetry snapshot. It shows the site's state, today's analytics and data-quality problems. An AI operator brief is planned.

## Run

You need Node 18 or newer. There are no dependencies to install.

```
npm start
```

Then open http://localhost:5173.

## Folder structure

| Folder | What's in it |
|---|---|
| `data/` | `snapshot.json`: the raw snapshot, unchanged from the brief and treated as an API response |
| `config/` | `rules.json` holds the data-quality rules and limits. `labels.json` holds field labels, units, statuses and the source and severity text |
| `src/data/` | Pure logic: `load` → `clean` → `alarms` → `calculate` (no DOM) |
| `src/ai/` | Builds the summary for the AI and calls n8n (Sprint 3) |
| `src/ui/` | One renderer per section: header, KPIs, site and comms, power, DC and solar, fuel, alarms |
| `src/main.js` | Wires the pipeline together: load → clean → calculate → render |
| `public/` | `index.html` and `styles/` (`tokens.css` holds every colour, `styles.css` the components) |
| `n8n/` | Exported n8n workflow, without credentials (Sprint 2–3) |
| `prompts/` | Operator-brief prompt: the one copy, sent to n8n (Sprint 3) |
| `scripts/` | `serve.mjs` local server; a secrets check comes in Sprint 3 |
| `docs/` | BRD, Scrum plan, design reference and tokens |

## Architecture

```
snapshot.json ─► load ─► clean (rules.json) ─► alarms ─► calculate ─► UI renderers
                                         └────────► cleaned summary ─► n8n agent ─► AI brief
```

- Data flows one way. The UI never calculates, and the data layer never renders.
- Rules, limits and labels live in `config/`, so the conclusions are not hardcoded.
- Only `src/data/load.js` needs to change when the live feed replaces the snapshot.
- All text from the JSON is inserted with `textContent`, so it is always escaped.

## Tests

```
npm test
```

The tests cover every data-quality rule (DQ-01…DQ-16), alarm parsing, the calculations and the shape validation. They run against the sample snapshot and against changed copies of it.

## AI agent (n8n Cloud)

The workflow is `n8n/workflow.json`:

```
Webhook → Validate request → Is valid?
  yes → Operator brief agent (chat model + brief format) → 200 {brief}
        agent error → 502
  no  → 400 {error}
```

The prompt lives only in `prompts/operator-brief.txt`. The dashboard sends that text with each request, so n8n never keeps its own copy.

**Setup (done once, by the owner, in n8n Cloud):**

1. **Workflows → Import from file** → choose `n8n/workflow.json`.
2. **Webhook node → Credential → Create new → Header Auth**:
   - Name: `X-Brief-Token`
   - Value: a long random string
3. **Chat model node → Credential**: add your LLM API key. The default model is `gpt-4o-mini`. To use another provider, swap this node; nothing else changes.
4. **Webhook node → Allowed Origins** stays at `http://localhost:5173`.
5. **Save**, then turn the workflow **Active**. Copy the **Production URL** from the Webhook node.
6. Copy `config/local.example.json` to `config/local.json`. Fill in:
   - `aiWebhookUrl`: the Production URL
   - `aiWebhookToken`: the same random string as in step 2

   Git ignores this file, so it is never committed.
7. Test it with `node scripts/test-webhook.mjs`. It should print `HTTP 200` and a brief.

## Repository

- `main` holds the reviewed work. Each sprint has its own branch: `sprint-1`, `sprint-2` and `sprint-3`.
- Every commit message starts with its story ID, for example `US-4.1: …`.
- The project owner creates the private GitHub repo and pushes it.
