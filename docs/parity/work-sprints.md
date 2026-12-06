# Work › Sprints

- **App route:** `/[org]/work/sprints`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='sprints';render()")` (or navigate there).
- **Prototype title:** Sprints
- **Target screenshot:** `reference/mockups/parity/work-sprints.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `spgo` | 18 | Growth DACH · Sprint 23: 10/41 pts · SOC Engineering · Sprint 9: 3/28 pts · Tor · Focus week 49: 2/8 pts | Read the prototype handler for data-a="spgo" |
| `msel` | 18 | German revenue · €2.9m / €4.2m · Partner-sourced pipeline · 18% / 30% · Germany 90-day plan · 45% done | Select an item in a list: it is highlighted and its content opens next to the list or in the drawer. |
| `view` | 4 | My work · Sprints · Workspaces | Navigation to another page (sidebar, tabs, links inside the page). |
| `wkv` | 4 | Cards · List · Kanban | View switch inside the page. |
| `ovf` | 3 | Active: 3 · Planned: 4 · Completed: 4 | Overview number or status that filters the list below. |
| `cbx` | 2 | Hide overview · Minimize Sprints | Collapse / expand a box (overview or content box); remembered per person. |
| `cbx2` | 1 | Double size overview | Double size overview: a second row of statistics, urgent tasks and key information. |
| `spcad` | 1 | Cadence | Read the prototype handler for data-a="spcad" |
| `spnew` | 1 | + New sprint | Read the prototype handler for data-a="spnew" |

## Parity check

- [ ] Layout and look match the screenshot at 1440 × 1000
- [ ] Every action above exists and does the same thing
- [ ] Clicking an item highlights it and opens the drawer (where the prototype does)
- [ ] Overview box: charts, collapse and double size (where the prototype has them)
- [ ] Differences on purpose are written in docs/decisions.md
