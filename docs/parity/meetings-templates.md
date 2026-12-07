# Meetings › Templates

- **App route:** `/[org]/meetings/templates`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='mtemplates';render()")` (or navigate there).
- **Prototype title:** Meeting templates
- **Target screenshot:** `reference/mockups/parity/meetings-templates.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `mtplgo` | 16 | Bi-weekly · 30 min1-1 check-inCoach the  · Edit template · Weekly · 30 minWeekly team check-inEvery | Read the prototype handler for data-a="mtplgo" |
| `mnewt` | 8 | Create meeting | Read the prototype handler for data-a="mnewt" |
| `view` | 6 | Meetings · Issues · Notes | Navigation to another page (sidebar, tabs, links inside the page). |
| `vseg` | 3 | Cards · List · By cadence | View switch (segmented buttons). |
| `mtnew` | 1 | + New template | Read the prototype handler for data-a="mtnew" |

## Parity check

- [ ] Layout and look match the screenshot at 1440 × 1000
- [ ] Every action above exists and does the same thing
- [ ] Clicking an item highlights it and opens the drawer (where the prototype does)
- [ ] Overview box: charts, collapse and double size (where the prototype has them)
- [ ] Differences on purpose are written in docs/decisions.md
