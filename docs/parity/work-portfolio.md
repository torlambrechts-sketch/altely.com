# Work › Portfolio

- **App route:** `/[org]/work/portfolio`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='portfolio';render()")` (or navigate there).
- **Prototype title:** Portfolio
- **Target screenshot:** `reference/mockups/parity/work-portfolio.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `wsgo` | 13 | Plan gate · Initiate gate · Germany market entry | Read the prototype handler for data-a="wsgo" |
| `gateDo` | 6 | Send back · Approve | Read the prototype handler for data-a="gateDo" |
| `view` | 4 | My work · Sprints · Workspaces | Navigation to another page (sidebar, tabs, links inside the page). |
| `ovf` | 4 | Proposed: 2 · Approved: 2 · In delivery: 3 | Overview number or status that filters the list below. |
| `wkv` | 3 | Roadmap · Capacity · Dependencies | View switch inside the page. |
| `cbx` | 2 | Hide overview · Minimize Portfolio | Collapse / expand a box (overview or content box); remembered per person. |
| `wsNewMenu` | 1 | + New workspace | Read the prototype handler for data-a="wsNewMenu" |

## Parity check

- [ ] Layout and look match the screenshot at 1440 × 1000
- [ ] Every action above exists and does the same thing
- [ ] Clicking an item highlights it and opens the drawer (where the prototype does)
- [ ] Overview box: charts, collapse and double size (where the prototype has them)
- [ ] Differences on purpose are written in docs/decisions.md
