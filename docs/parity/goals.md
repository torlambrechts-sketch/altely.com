# Home › My goals

- **App route:** `/[org]/goals`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='goals';render()")` (or navigate there).
- **Prototype title:** Individual goals
- **Target screenshot:** `reference/mockups/parity/goals.png`
- **After clicking the first item:** `reference/mockups/parity/goals-open.png` (row highlighted, drawer open on `pgoal:pg1`)

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `gp` | 8 | MOMarta O.Group CCO1 goal · 1 at risk58% · SOSamuel O.Head of SOC1 goal67%0 of 1 · LVLena V.COONo goals yetSuggest a templa | Read the prototype handler for data-a="gp" |
| `view` | 6 | My dashboard · Inbox 9 · Goals | Navigation to another page (sidebar, tabs, links inside the page). |
| `ttgo` | 6 | Suggest a template | Read the prototype handler for data-a="ttgo" |
| `open` | 5 | PerformanceDeliver the area’s strategic  · DevelopmentBuild the leadership benchOn  · BehaviourModel the company valuesOn trac | Click a row, card or name: the item is highlighted and its detail drawer slides in from the right (Overview tab, details, children, progress, activity). Close with × or Esc. |
| `wkv` | 2 | List · Kanban | View switch inside the page. |
| `cbx` | 2 | Minimize Goals · Minimize Team goals | Collapse / expand a box (overview or content box); remembered per person. |
| `cmx` | 1 | + Goal ▾ | Read the prototype handler for data-a="cmx" |

## Parity check

- [x] Layout and look match the screenshot at 1440 × 1000 (app: `e2e/screenshots/parity/goals.png`)
- [x] Every action above exists and does the same thing: `gp` (person picker and person rows), `ttgo` (Suggest a template → Templates filtered to goals), `open` (goal in the drawer), `wkv` (List · Kanban), `cbx` (both boxes), `cmx` (+ Goal ▾: new goal or from a template)
- [x] Clicking an item highlights it and opens the drawer
- [x] Overview box: none on this page in the prototype (summary in the heading)
- [x] Differences on purpose are written in docs/decisions.md
