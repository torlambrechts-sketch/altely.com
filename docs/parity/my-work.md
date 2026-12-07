# Home › My work

- **App route:** `/[org]/my-work`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='mywork';render()")` (or navigate there).
- **Prototype title:** Good afternoon, Tor
- **Target screenshot:** `reference/mockups/parity/my-work.png`
- **After clicking the first item:** `reference/mockups/parity/my-work-open.png` (row highlighted, drawer open on `task:f4`)

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `open` | 13 | Review Germany recovery plan with Paul · 2027 budget frame sign-off with CFO · Approve licence renegotiation mandate | Click a row, card or name: the item is highlighted and its detail drawer slides in from the right (Overview tab, details, children, progress, activity). Close with × or Esc. |
| `spgo` | 5 | Tor · Focus week 49 Day 2/5 · 2/8 pts · Focus week 49 | Read the prototype handler for data-a="spgo" |
| `tdone` | 5 | Complete Board pack: Q4 strategy status · Complete 2027 budget frame sign-off with · Complete Review Germany recovery plan wi | Complete a task from the list. |
| `focus` | 5 | Remove from today's focus · Add to today's focus | Read the prototype handler for data-a="focus" |
| `view` | 4 | My work · Sprints · Workspaces | Navigation to another page (sidebar, tabs, links inside the page). |
| `ibopen` | 4 | Reply to Samuel O. · Reply to Ida L. · Reply to Jonas H. | Read the prototype handler for data-a="ibopen" |
| `wkv` | 3 | List · Kanban · Week planner | View switch inside the page. |
| `cbx` | 2 | Hide overview · Minimize My work | Collapse / expand a box (overview or content box); remembered per person. |
| `wsgo` | 2 | Germany market entry At risk · Germany market entry | Read the prototype handler for data-a="wsgo" |
| `tnew` | 1 | + New task ▾ | Read the prototype handler for data-a="tnew" |
| `sunew` | 1 | Stand-up due today | Read the prototype handler for data-a="sunew" |
| `mwmen` | 1 | 4 mentions | Read the prototype handler for data-a="mwmen" |

## Parity check

- [ ] Layout and look match the screenshot at 1440 × 1000
- [ ] Every action above exists and does the same thing
- [ ] Clicking an item highlights it and opens the drawer (where the prototype does)
- [ ] Overview box: charts, collapse and double size (where the prototype has them)
- [ ] Differences on purpose are written in docs/decisions.md
