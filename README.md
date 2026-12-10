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

## AI agent (n8n Cloud)

Set up in Sprint 2 and 3:

1. Import `n8n/workflow.json` into your n8n Cloud workspace.
2. Add your LLM credential in n8n.
3. Copy `config/local.example.json` to `config/local.json`.
4. Put the webhook URL and token into `config/local.json`. Git ignores this file, so it is never committed.

## Repository

- `main` holds the reviewed work. Each sprint has its own branch: `sprint-1`, `sprint-2` and `sprint-3`.
- Every commit message starts with its story ID, for example `US-4.1: …`.
- The project owner creates the private GitHub repo and pushes it.
