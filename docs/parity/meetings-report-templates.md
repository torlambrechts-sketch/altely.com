# Meetings › Report templates

- **App route:** `/[org]/meetings/report-templates`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='rtpl';render()")` (or navigate there).
- **Prototype title:** Report templates
- **Target screenshot:** `reference/mockups/parity/meetings-report-templates.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `view` | 11 | Meetings · Issues · Notes | Navigation to another page (sidebar, tabs, links inside the page). |
| `bpnew` | 5 | Use template | Read the prototype handler for data-a="bpnew" |
| `cbx` | 1 | Minimize Report templates | Collapse / expand a box (overview or content box); remembered per person. |
| `cmx` | 1 | + New board pack ▾ | Read the prototype handler for data-a="cmx" |

## Parity check

- [x] Layout and look match the screenshot at 1440 × 1000
- [x] Every action above exists and does the same thing
- [x] Clicking an item highlights it and opens the drawer (where the prototype does)
- [x] Overview box: charts, collapse and double size (where the prototype has them)
- [x] Differences on purpose are written in docs/decisions.md
