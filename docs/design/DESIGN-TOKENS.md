# Design tokens — taken from the reference

**Reference:** [reference-dashboard.webp](reference-dashboard.webp). Only the **colours and styling** are taken from it. The layout, content and charts are our own, built from the telemetry JSON.

The hex values were sampled from the image by eye. When I build `public/styles/tokens.css`, I'll check them against the image side by side.

## 1. Surfaces

| Token | Hex | Used for |
|---|---|---|
| `--bg-page` | `#F4F4F6` | Page behind the app frame |
| `--bg-app` | `#FAFAFA` | App frame / main area |
| `--bg-card` | `#FFFFFF` | Cards, header bar, sidebar |
| `--bg-subtle` | `#F6F6F7` | Inputs, search, table header, chips |
| `--border` | `#EEEEF0` | Card borders, table row lines |
| `--grid-line` | `#F1F1F3` | Chart grid lines |

## 2. Text

| Token | Hex | Used for |
|---|---|---|
| `--text-strong` | `#18181B` | Page title, KPI numbers |
| `--text` | `#27272A` | Card titles, table values |
| `--text-muted` | `#71717A` | Subtitles, "from last month", axis labels |
| `--text-faint` | `#A1A1AA` | Section labels (MAIN MENU), placeholders |

## 3. Brand and accents

| Token | Hex | Seen in the reference |
|---|---|---|
| `--primary` | `#F47A3A` | Share button, active nav, main bars, donut |
| `--primary-hover` | `#E8662A` | Darker end of the button gradient |
| `--primary-gradient` | `#FF9A5C → #F26B2E` | Share / Upgrade buttons |
| `--primary-soft` | `#FCE4D6` | Light bar segment, heatmap low end |
| `--primary-tint` | `#FFF3EC` | Active nav background glow |
| `--pink` | `#F0567F` | Followers icon, impressions icon |
| `--magenta` | `#D94FE6` | 18–20 bar, TikTok badge |
| `--purple` | `#8B7CF6` | Engagement icon |
| `--green` | `#5CD67A` | 35–44 bar, Facebook badge, neutral share |
| `--cyan` | `#2EC4E6` | 45+ bar, LinkedIn badge, negative share |
| `--olive` | `#C2C54A` | Reach icon |

**Backdrop glow:** warm `rgba(244,122,58,.16)` at the top left and cool `rgba(217,79,230,.10)` at the bottom right, over `--bg-page`.

**Heatmap scale (low → high):** `#FCE7DB` · `#F9C9AE` · `#F6A47A` · `#F27A3A`

## 4. Telemetry status colours (our mapping onto this palette)

Every status always shows **icon + text + colour** (NFR-10).

| Status | Text / icon | Background | Icon |
|---|---|---|---|
| ok | `#1F9D45` | `#E8F8EC` | ✓ |
| suspicious (warning) | `#E8662A` | `#FEEEE4` | ⚠ |
| invalid (critical) | `#E03E6B` | `#FDE8EE` | ✕ |
| missing ("No data") | `#71717A` | `#F3F4F6` | – |
| stale | `#7C6CF0` | `#EFEDFE` | ⏱ |
| untrusted (node offline) | `#C23FD4` | `#FAE8FC` | ⊘ |
| unknown_code | `#1AA6C9` | `#E3F6FC` | ? |

**Alarm severity:** Critical = invalid pink, Major = primary orange, Minor = suspicious orange, Event = cyan, unknown = grey.

**Power sources in charts:** battery = `--green`, generator = `--primary`, grid = `--cyan`, solar = `--olive`.

## 5. Shape, spacing and type

| Token | Value |
|---|---|
| `--radius-card` | `14px` |
| `--radius-inner` | `10px` (chart tooltips, chips) |
| `--radius-pill` | `999px` (buttons, dropdowns, badges, growth pills) |
| `--shadow-card` | `0 1px 2px rgba(16,24,40,.04), 0 4px 16px rgba(16,24,40,.04)` |
| `--shadow-button` | `0 6px 16px rgba(244,122,58,.35)` (primary only) |
| `--gap` | `16px` between cards, `20–24px` card padding |
| Font | `Inter, "Segoe UI", system-ui, sans-serif` |
| Page title | 24px / 600 |
| Card title | 14px / 600 |
| KPI number | 28px / 600, tabular numbers |
| Body / table | 13px / 400 |
| Small label | 11px / 400, muted |

## 6. Component patterns to copy

- **KPI card:** white card with the title at the top left and a round coloured icon at the top right. A large number sits below with a small green growth pill. A muted caption sits underneath.
- **Growth / status pill:** small rounded pill with a soft background and coloured text, e.g. `↗ +8%`.
- **Dropdown chip:** white pill with a thin border and a chevron, e.g. "6 Month ⌄".
- **Primary button:** orange gradient pill with white text and a soft orange shadow.
- **Secondary button:** white pill with a thin border, an icon and dark text, e.g. "Export CSV".
- **Bars:** rounded top corners (about 6px), with the value label in a small white pill above the bar.
- **Donut:** thick ring with rounded segment ends and the total in the centre. The legend uses square colour dots.
- **Table:** no vertical lines, thin row dividers, muted header and coloured platform badges.
- **Sidebar:** active item has an orange icon tile and a soft orange glow on the right.
