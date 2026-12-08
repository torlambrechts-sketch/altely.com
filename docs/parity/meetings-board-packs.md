# Meetings › Board packs

- **App route:** `/[org]/meetings/board-packs`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='board';render()")` (or navigate there).
- **Prototype title:** Board packs
- **Target screenshot:** `reference/mockups/parity/meetings-board-packs.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `view` | 11 | Meetings · Issues · Notes | Navigation to another page (sidebar, tabs, links inside the page). |
| `msel` | 4 | Offer a relocation package (up to € 10 k · Approve 2027 budget frame of € 9.6 m · Approve the 2027 budget frame of € 9.6 m | Select an item in a list: it is highlighted and its content opens next to the list or in the drawer. |
| `mgo` | 4 | Board review — 2027 budget approval · Board review — Q4 results · Board review — Q1 status | Read the prototype handler for data-a="mgo" |
| `bpgo` | 3 | Open board pack · 10 Dec · Board pack — growth companyBoar · 22 Oct · Board pack — growth companyBoar | Read the prototype handler for data-a="bpgo" |
| `cbx` | 2 | Hide overview · Minimize Board packs | Collapse / expand a box (overview or content box); remembered per person. |
| `cmx` | 1 | + New board pack ▾ | Read the prototype handler for data-a="cmx" |

## Parity check

- [x] Layout and look match the screenshot at 1440 × 1000
- [x] Every action above exists and does the same thing
- [x] Clicking an item highlights it and opens the drawer (where the prototype does)
- [x] Overview box: charts, collapse and double size (where the prototype has them)
- [x] Differences on purpose are written in docs/decisions.md
