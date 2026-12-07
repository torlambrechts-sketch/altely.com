# Strategy › Health

- **App route:** `/[org]/strategy/health`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='health';render()")` (or navigate there).
- **Prototype title:** Strategy health
- **Target screenshot:** `reference/mockups/parity/strategy-health.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `hv` | 22 | Open Focus: 90 · Open Check-in discipline: 48 · Open Key result quality: 11 | Read the prototype handler for data-a="hv" |
| `view` | 5 | Foundation · Strategy tree · Plan | Navigation to another page (sidebar, tabs, links inside the page). |
| `hraise` | 5 | Add to issues | Read the prototype handler for data-a="hraise" |
| `msel` | 4 | Open | Select an item in a list: it is highlighted and its content opens next to the list or in the drawer. |
| `cbx` | 2 | Hide overview · Minimize Health | Collapse / expand a box (overview or content box); remembered per person. |
| `cbx2` | 1 | Double size overview | Double size overview: a second row of statistics, urgent tasks and key information. |

## Parity check

- [x] Layout and look match the screenshot at 1440 × 1000
- [x] Every action above exists and does the same thing
- [x] Clicking an item highlights it and opens the drawer (where the prototype does)
- [x] Overview box: charts, collapse and double size (where the prototype has them)
- [x] Differences on purpose are written in docs/decisions.md
