# Work › Workspaces

- **App route:** `/[org]/work/workspaces`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='workspaces';render()")` (or navigate there).
- **Prototype title:** Workspaces
- **Target screenshot:** `reference/mockups/parity/work-workspaces.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `wsgo` | 16 | Hamburg office setup: 0 % · NIS2 compliance service: 0 % · Nordic SOC expansion · Sweden: 0 % | Read the prototype handler for data-a="wsgo" |
| `msel` | 13 | Germany 90-day plan · 45% done · Partner program DACH · 30% done · German revenue · €2.9m / €4.2m | Select an item in a list: it is highlighted and its content opens next to the list or in the drawer. |
| `ovf` | 5 | On track: 6 · At risk: 1 · Off track: 0 | Overview number or status that filters the list below. |
| `view` | 4 | My work · Sprints · Workspaces | Navigation to another page (sidebar, tabs, links inside the page). |
| `wkv` | 3 | Cards · List · Kanban | View switch inside the page. |
| `cbx` | 2 | Hide overview · Minimize Workspaces | Collapse / expand a box (overview or content box); remembered per person. |
| `cbx2` | 1 | Double size overview | Double size overview: a second row of statistics, urgent tasks and key information. |
| `wsNewMenu` | 1 | + New workspace | Read the prototype handler for data-a="wsNewMenu" |

## Parity check

- [ ] Layout and look match the screenshot at 1440 × 1000
- [ ] Every action above exists and does the same thing
- [ ] Clicking an item highlights it and opens the drawer (where the prototype does)
- [ ] Overview box: charts, collapse and double size (where the prototype has them)
- [ ] Differences on purpose are written in docs/decisions.md
