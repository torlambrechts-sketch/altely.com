# Meetings › Issues

- **App route:** `/[org]/meetings/issues`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='missues';render()")` (or navigate there).
- **Prototype title:** Issues
- **Target screenshot:** `reference/mockups/parity/meetings-issues.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `msel` | 17 | Hiring lead time for German-speaking ana · Partner-sourced deals stall at legal rev · Licence renewals push cost per seat abov | Select an item in a list: it is highlighted and its content opens next to the list or in the drawer. |
| `issprio` | 15 | Set as priority 1 · Set as priority 2 · Set as priority 3 | Read the prototype handler for data-a="issprio" |
| `view` | 6 | Meetings · Issues · Notes | Navigation to another page (sidebar, tabs, links inside the page). |
| `issvote` | 5 | Remove your vote · Vote this up | Read the prototype handler for data-a="issvote" |
| `isssolve` | 5 | Solve | Read the prototype handler for data-a="isssolve" |
| `ovf` | 3 | Open: 5 · Solved: 1 · Management review: 5 | Overview number or status that filters the list below. |
| `cbx` | 2 | Hide overview · Minimize Issues | Collapse / expand a box (overview or content box); remembered per person. |
| `vseg` | 2 | Ranked list · Board | View switch (segmented buttons). |
| `issnew` | 1 | + Issue | Read the prototype handler for data-a="issnew" |

## Parity check

- [ ] Layout and look match the screenshot at 1440 × 1000
- [ ] Every action above exists and does the same thing
- [ ] Clicking an item highlights it and opens the drawer (where the prototype does)
- [ ] Overview box: charts, collapse and double size (where the prototype has them)
- [ ] Differences on purpose are written in docs/decisions.md
