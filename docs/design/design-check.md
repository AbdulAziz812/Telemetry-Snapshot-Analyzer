# Design check (US-14.4)

| Reference | Dashboard |
|---|---|
| ![reference](reference-dashboard.webp) | ![dashboard](dashboard-1440.jpg) |

## What matches

The **colours and styling** come from `public/styles/tokens.css`. No raw hex values appear anywhere else.

- **Surfaces:** a light grey page, an off-white app frame, white cards with a thin border and a soft shadow, and 14 px corners.
- **Primary orange `#F47A3A`:** the gradient pill button with an orange shadow ("Load new JSON" here, "Share" in the reference), the active nav item with its orange icon tile and fading glow, and chart bars.
- **Round icons on KPI cards:** the reference's pink, purple and olive circles are reused, with green and orange added.
- **Pills:** soft background with coloured text, like the growth pills. Used for statuses, severities and coverage checks.
- **White secondary pill button** with a thin border, like "Export CSV". Used for "Reset to sample" and "Regenerate".
- **Tables:** muted header band with rounded ends, thin row dividers and no vertical lines. Alarm type badges sit where the platform badges are in the reference.
- **Type:** Inter / Segoe UI, a 24 px title at weight 500, 28 px KPI numbers, 13 px body text, 11 px muted labels.
- **Backdrop:** a warm orange glow at the top left and a soft violet glow at the bottom right.

## Intentional differences

- **Layout and content:** come from the telemetry JSON (five site groups, analytics, data quality, AI brief), not from the social-media layout.
- **Status colours:** the reference has no red or purple status scale, so they were mapped onto its palette (see `DESIGN-TOKENS.md` §4). Each status also has an icon and text, so colour is never the only signal.
- **Colour values:** sampled by eye from a compressed image, so small differences in shade are possible. To adjust a colour, change one token in `tokens.css`.
