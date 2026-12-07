# Strategy › Plan

- **App route:** `/[org]/strategy/plan`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='outline';render()")` (or navigate there).
- **Prototype title:** Northwind Group · Strategic plan 2026–2029
- **Target screenshot:** `reference/mockups/parity/strategy-plan.png`
- **After clicking the first item:** `reference/mockups/parity/strategy-plan-open.png` (row highlighted, drawer open on `pillar:p1`)

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `open` | 48 | PillarWin mid-market managed services Ma · ObjectiveGrow managed-services revenue i · Key resultGerman revenue · €2.9m / €4.2m | Click a row, card or name: the item is highlighted and its detail drawer slides in from the right (Overview tab, details, children, progress, activity). Close with × or Esc. |
| `orAdd` | 48 | Insert below | Insert a row below (hover action on the row). |
| `orMenu` | 48 | More actions | Row ⋯ menu with more actions. |
| `fold` | 18 | Collapse Win mid-market managed services · Collapse Grow managed-services revenue i · Collapse Build a partner channel in DACH | Expand / collapse a row. |
| `ost` | 7 | Outline · List · Kanban | Plan view switch: Outline · List · Kanban · Timeline · Columns · Map · Heat map (segmented buttons). |
| `view` | 5 | Foundation · Strategy tree · Plan | Navigation to another page (sidebar, tabs, links inside the page). |
| `ovf` | 4 | Filter the plan to Win mid-market manage · Filter the plan to Security at the core  · Filter the plan to One European operatin | Overview number or status that filters the list below. |
| `cbx` | 2 | Hide overview · Minimize Plan | Collapse / expand a box (overview or content box); remembered per person. |
| `cbx2` | 1 | Double size overview | Double size overview: a second row of statistics, urgent tasks and key information. |
| `pvSide` | 1 | View the plan and its version history | Read the prototype handler for data-a="pvSide" |
| `new` | 1 | + New objective | Create button (often with a dropdown of item types). |
| `expand` | 1 | Expand all | Expand all rows. |
| `collapse` | 1 | Collapse to pillars | Collapse to top level. |

## Parity check

- [ ] Layout and look match the screenshot at 1440 × 1000
- [ ] Every action above exists and does the same thing
- [ ] Clicking an item highlights it and opens the drawer (where the prototype does)
- [ ] Overview box: charts, collapse and double size (where the prototype has them)
- [ ] Differences on purpose are written in docs/decisions.md
