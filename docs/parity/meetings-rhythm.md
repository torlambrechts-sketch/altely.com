# Home › Meetings

- **App route:** `/[org]/meetings/rhythm`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='meetings';render()")` (or navigate there).
- **Prototype title:** Operating rhythm
- **Target screenshot:** `reference/mockups/parity/meetings-rhythm.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `view` | 10 | Meetings · Issues · Notes | Navigation to another page (sidebar, tabs, links inside the page). |
| `lrt` | 8 | 1-1 check-inBi-weekly · 30 min · Weekly team check-inWeekly · 30 min · Management reviewMonthly · 90 min | Read the prototype handler for data-a="lrt" |
| `mgo` | 5 | Weekly check-in: 8.2 · Strategy offsite — 2027 refresh: 8.8 · 1-1s with owners: 8.0 | Read the prototype handler for data-a="mgo" |
| `vseg` | 4 | Rhythm · List · Calendar | View switch (segmented buttons). |
| `cbx` | 2 | Hide overview · Minimize Meetings | Collapse / expand a box (overview or content box); remembered per person. |
| `mtnew` | 1 | + Ritual | Read the prototype handler for data-a="mtnew" |
| `meet` | 1 | Prepare | Read the prototype handler for data-a="meet" |
| `mrunat` | 1 | Start live meeting | Read the prototype handler for data-a="mrunat" |

## Parity check

- [ ] Layout and look match the screenshot at 1440 × 1000
- [ ] Every action above exists and does the same thing
- [ ] Clicking an item highlights it and opens the drawer (where the prototype does)
- [ ] Overview box: charts, collapse and double size (where the prototype has them)
- [ ] Differences on purpose are written in docs/decisions.md
