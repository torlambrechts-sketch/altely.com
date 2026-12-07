# Home › Strategy foundation

- **App route:** `/[org]/strategy/foundation`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='foundation';render()")` (or navigate there).
- **Prototype title:** Northwind Strategy 2026–2029
- **Target screenshot:** `reference/mockups/parity/strategy-foundation.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `msel` | 22 | SOSOC customers 101 → 104Three new SOC c · JHGross margin 29.1% → 29.4%Licence cost · SOMDR attach on new deals 58% → 62%Samue | Select an item in a list: it is highlighted and its content opens next to the list or in the drawer. |
| `view` | 14 | Foundation · Strategy tree · Plan | Navigation to another page (sidebar, tabs, links inside the page). |
| `fndtab` | 13 | Overview · Pillars· 1 off · Where to play | Read the prototype handler for data-a="fndtab" |
| `open` | 11 | 1Off trackWin mid-market managed service · 2At riskSecurity at the core We willEver · 3At riskOne European operating model We  | Click a row, card or name: the item is highlighted and its detail drawer slides in from the right (Overview tab, details, children, progress, activity). Close with × or Esc. |
| `cbx` | 2 | Hide overview · Minimize foundation | Collapse / expand a box (overview or content box); remembered per person. |
| `wkv` | 2 | Timeline · Compare versions | View switch inside the page. |
| `fedit` | 1 | Edit foundation | Read the prototype handler for data-a="fedit" |
| `cbx2` | 1 | Double size overview | Double size overview: a second row of statistics, urgent tasks and key information. |
| `fte` | 1 | Edit | Read the prototype handler for data-a="fte" |
| `pfgo` | 1 | Open in Plan | Read the prototype handler for data-a="pfgo" |
| `shout` | 1 | + Give a shout-out | Read the prototype handler for data-a="shout" |

## Parity check

- [x] Layout and look match the screenshot at 1440 × 1000
- [x] Every action above exists and does the same thing
- [x] Clicking an item highlights it and opens the drawer (where the prototype does)
- [x] Overview box: charts, collapse and double size (where the prototype has them)
- [x] Differences on purpose are written in docs/decisions.md
