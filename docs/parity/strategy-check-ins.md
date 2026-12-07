# Home › Check-ins

- **App route:** `/[org]/strategy/check-ins`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='checkins';render()")` (or navigate there).
- **Prototype title:** Check-ins
- **Target screenshot:** `reference/mockups/parity/strategy-check-ins.png`
- **After clicking the first item:** `reference/mockups/parity/strategy-check-ins-open.png` (row highlighted, drawer open on `pillar:p1`)

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `open` | 51 | Win mid-market managed services · ObjectiveGrow managed-services revenue i · Grow managed-services revenue in DACH | Click a row, card or name: the item is highlighted and its detail drawer slides in from the right (Overview tab, details, children, progress, activity). Close with × or Esc. |
| `ckOpen` | 20 | Start check-in · Check in | Read the prototype handler for data-a="ckOpen" |
| `ckR` | 7 | Needs attention19 · Off track2 · At risk7 | Read the prototype handler for data-a="ckR" |
| `view` | 5 | Foundation · Strategy tree · Plan | Navigation to another page (sidebar, tabs, links inside the page). |
| `ckOwner` | 5 | Marta O.: 0/6 · Paul W.: 0/3 · Ida L.: 0/3 | Read the prototype handler for data-a="ckOwner" |
| `ovf` | 4 | Improved: 1 · Worse: 4 · Unchanged: 2 | Overview number or status that filters the list below. |
| `wsgo` | 3 | Germany market entry · SOC automation programme · Career framework v1 | Read the prototype handler for data-a="wsgo" |
| `cbx` | 2 | Hide overview · Minimize Check-ins | Collapse / expand a box (overview or content box); remembered per person. |
| `vseg` | 2 | Diagram · Board | View switch (segmented buttons). |
| `cbx2` | 1 | Double size overview | Double size overview: a second row of statistics, urgent tasks and key information. |

## Parity check

- [x] Layout and look match the screenshot at 1440 × 1000
- [x] Every action above exists and does the same thing
- [x] Clicking an item highlights it and opens the drawer (where the prototype does)
- [x] Overview box: charts, collapse and double size (where the prototype has them)
- [x] Differences on purpose are written in docs/decisions.md
