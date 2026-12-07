# Home › My dashboard

- **App route:** `/[org]/home`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='home';render()")` (or navigate there).
- **Prototype title:** Good evening, Tor
- **Target screenshot:** `reference/mockups/parity/home.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `view` | 25 | My dashboard · Inbox 9 · Goals | Navigation to another page (sidebar, tabs, links inside the page). |
| `open` | 21 | Win mid-market managed services5733 % · Security at the core3550 % · One European operating model3446 % | Click a row, card or name: the item is highlighted and its detail drawer slides in from the right (Overview tab, details, children, progress, activity). Close with × or Esc. |
| `msel` | 18 | German revenueOff track · 38 % · Germany 90-day planDelayed · 45 % · Gross marginAt risk · 48 % | Select an item in a list: it is highlighted and its content opens next to the list or in the drawer. |
| `decgo` | 9 | Decide: Approve 2027 budget frame of € 9 · Decide: Approve the 2027 budget frame of · Decide | Read the prototype handler for data-a="decgo" |
| `hdtab` | 5 | This week · My key results · My work | Tabs inside a home box. |
| `sort` | 4 | Initiative ⬍ · Owner ⬍ · Due ⬍ | Sort by column header. |
| `cbx` | 2 | Hide overview · Minimize dashboard | Collapse / expand a box (overview or content box); remembered per person. |
| `cbx2` | 1 | Double size overview | Double size overview: a second row of statistics, urgent tasks and key information. |
| `meet` | 1 | Prepare | Read the prototype handler for data-a="meet" |
| `mrunat` | 1 | Start live | Read the prototype handler for data-a="mrunat" |

## Parity check

- [ ] Layout and look match the screenshot at 1440 × 1000
- [ ] Every action above exists and does the same thing
- [ ] Clicking an item highlights it and opens the drawer (where the prototype does)
- [ ] Overview box: charts, collapse and double size (where the prototype has them)
- [ ] Differences on purpose are written in docs/decisions.md
