# Home › Strategy map

- **App route:** `/[org]/map/cascade`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='map';render()")` (or navigate there).
- **Prototype title:** Strategy map: from ambition to tasks
- **Target screenshot:** `reference/mockups/parity/map-cascade.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `msel` | 19 | Ambition2029: 70 % recurring revenue sha · PillarWin mid-market managed servicesMOM · ObjectiveGrow managed-services revenue i | Select an item in a list: it is highlighted and its content opens next to the list or in the drawer. |
| `mtog` | 19 | Collapse 2029: 70 % recurring revenue sh · Collapse Win mid-market managed services · Expand Grow managed-services revenue in  | Expand / collapse one branch on the map. |
| `view` | 6 | Plans · Objectives · Viewer | Navigation to another page (sidebar, tabs, links inside the page). |
| `mz` | 2 | Zoom out · Zoom in | Map canvas zoom in / out with % label. |
| `mall` | 2 | Expand all · Collapse to top levels | Expand all / collapse to top levels on the map. |
| `medit` | 1 | Edit map | Edit mode on the map. |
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
