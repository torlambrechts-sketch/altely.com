# Meetings › Risk register

- **App route:** `/[org]/meetings/risks`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='risks';render()")` (or navigate there).
- **Prototype title:** Risk register
- **Target screenshot:** `reference/mockups/parity/meetings-risks.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `msel` | 12 | German market entry slips a further quar · Shortage of senior SOC analysts · Margin pressure from fixed-price contrac | Select an item in a list: it is highlighted and its content opens next to the list or in the drawer. |
| `view` | 11 | Meetings · Issues · Notes | Navigation to another page (sidebar, tabs, links inside the page). |
| `cbx` | 2 | Hide overview · Minimize Risks | Collapse / expand a box (overview or content box); remembered per person. |
| `vseg` | 2 | Register · Heat map | View switch (segmented buttons). |
| `rknew` | 1 | + Risk | Read the prototype handler for data-a="rknew" |

## Parity check

- [x] Layout and look match the screenshot at 1440 × 1000
- [x] Every action above exists and does the same thing
- [x] Clicking an item highlights it and opens the drawer (where the prototype does)
- [x] Overview box: charts, collapse and double size (where the prototype has them)
- [x] Differences on purpose are written in docs/decisions.md
