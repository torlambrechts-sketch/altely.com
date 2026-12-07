# Meetings › Notes

- **App route:** `/[org]/meetings/notes`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='mnotes';render()")` (or navigate there).
- **Prototype title:** Notes
- **Target screenshot:** `reference/mockups/parity/meetings-notes.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `nsel` | 18 | Weekly team check-in · 27 NovWeekly chec · Strategy offsite · 26 NovStrategy offsit · 1-1 check-in · 24 Nov1-1s with ownersHow | Read the prototype handler for data-a="nsel" |
| `view` | 6 | Meetings · Issues · Notes | Navigation to another page (sidebar, tabs, links inside the page). |
| `vseg` | 5 | Reader · Cards · List | View switch (segmented buttons). |
| `nrk` | 3 | All 2 · Tasks 1 · Risks 1 | Read the prototype handler for data-a="nrk" |
| `mkgo` | 2 | Add to risks · Create task | Read the prototype handler for data-a="mkgo" |
| `mkdel` | 2 | Remove mark | Read the prototype handler for data-a="mkdel" |
| `cbx` | 1 | Minimize Notes | Collapse / expand a box (overview or content box); remembered per person. |
| `mnotego` | 1 | Edit notes | Read the prototype handler for data-a="mnotego" |
| `rollw` | 1 | Roll over | Read the prototype handler for data-a="rollw" |
| `mgo` | 1 | Open meeting | Read the prototype handler for data-a="mgo" |

## Parity check

- [x] Layout and look match the screenshot at 1440 × 1000
- [x] Every action above exists and does the same thing
- [x] Clicking an item highlights it and opens the drawer (where the prototype does)
- [x] Overview box: charts, collapse and double size (where the prototype has them)
- [x] Differences on purpose are written in docs/decisions.md
