# Meetings › Committees

- **App route:** `/[org]/meetings/committees`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='committees';render()")` (or navigate there).
- **Prototype title:** Board and committees
- **Target screenshot:** `reference/mockups/parity/meetings-committees.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `view` | 11 | Meetings · Issues · Notes | Navigation to another page (sidebar, tabs, links inside the page). |
| `osel` | 4 | BRBen R.Chair of the board · IDIngrid D.Investor director · ESErik S.Independent director | Read the prototype handler for data-a="osel" |
| `msel` | 3 | Audit & risk committee · Remuneration committee · Nomination & governance committee | Select an item in a list: it is highlighted and its content opens next to the list or in the drawer. |
| `cmmeet` | 3 | Schedule meeting | Read the prototype handler for data-a="cmmeet" |
| `cbx` | 1 | Minimize Committees | Collapse / expand a box (overview or content box); remembered per person. |
| `cmnew` | 1 | + Committee | Read the prototype handler for data-a="cmnew" |

## Parity check

- [ ] Layout and look match the screenshot at 1440 × 1000
- [ ] Every action above exists and does the same thing
- [ ] Clicking an item highlights it and opens the drawer (where the prototype does)
- [ ] Overview box: charts, collapse and double size (where the prototype has them)
- [ ] Differences on purpose are written in docs/decisions.md
