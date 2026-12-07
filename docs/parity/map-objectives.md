# Map › Objectives

- **App route:** `/[org]/map/objectives`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='mdrill';render()")` (or navigate there).
- **Prototype title:** Grow managed-services revenue in DACH
- **Target screenshot:** `reference/mockups/parity/map-objectives.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `view` | 6 | Plans · Objectives · Viewer | Navigation to another page (sidebar, tabs, links inside the page). |
| `mz` | 2 | Zoom out · Zoom in | Map canvas zoom in / out with % label. |
| `msel` | 1 | Open objective details | Select an item in a list: it is highlighted and its content opens next to the list or in the drawer. |
| `new` | 1 | + New objective | Create button (often with a dropdown of item types). |
| `mfit` | 1 | Fit to screen | Map canvas fit to screen. |
| `m100` | 1 | Actual size | Map canvas actual size. |
| `mfs` | 1 | Full screen | Map canvas full screen (Esc to leave). |

## Parity check

- [ ] Layout and look match the screenshot at 1440 × 1000
- [ ] Every action above exists and does the same thing
- [ ] Clicking an item highlights it and opens the drawer (where the prototype does)
- [ ] Overview box: charts, collapse and double size (where the prototype has them)
- [ ] Differences on purpose are written in docs/decisions.md
