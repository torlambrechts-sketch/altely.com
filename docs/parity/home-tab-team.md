# Home › Team

- **App route:** `/[org]/home?tab=team`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='dteam';render()")` (or navigate there).
- **Prototype title:** Partner channel
- **Target screenshot:** `reference/mockups/parity/home-tab-team.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `view` | 21 | My dashboard · Inbox 9 · Goals | Navigation to another page (sidebar, tabs, links inside the page). |
| `msel` | 12 | German revenueOff track · 38 % · Germany 90-day planDelayed · 45 % · Partner-sourced pipelineAt risk · 40 % | Select an item in a list: it is highlighted and its content opens next to the list or in the drawer. |
| `dteamset` | 7 | Northwind Germany GmbH · Partner channel · SOC Engineering | Read the prototype handler for data-a="dteamset" |
| `hdtab` | 5 | Overview · Key results · Work | Tabs inside a home box. |
| `cbx` | 2 | Hide overview · Minimize dashboard | Collapse / expand a box (overview or content box); remembered per person. |
| `cbx2` | 1 | Double size overview | Double size overview: a second row of statistics, urgent tasks and key information. |
| `spgo` | 1 | Growth DACH · Sprint 23 | Read the prototype handler for data-a="spgo" |
| `wsgo` | 1 | DEGermany market entryAt risk8/25 items | Read the prototype handler for data-a="wsgo" |
| `osel` | 1 | Open Emma B. | Read the prototype handler for data-a="osel" |

## Parity check

- [ ] Layout and look match the screenshot at 1440 × 1000
- [ ] Every action above exists and does the same thing
- [ ] Clicking an item highlights it and opens the drawer (where the prototype does)
- [ ] Overview box: charts, collapse and double size (where the prototype has them)
- [ ] Differences on purpose are written in docs/decisions.md
