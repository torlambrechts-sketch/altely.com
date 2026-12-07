# Strategy › Strategy tree

- **App route:** `/[org]/strategy/tree`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='stree';render()")` (or navigate there).
- **Prototype title:** Strategy tree
- **Target screenshot:** `reference/mockups/parity/strategy-tree.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `stgo` | 13 | Northwind Group · Sales & Marketing · Northwind Germany GmbH | Open a unit (switches the unit at the top). |
| `view` | 5 | Foundation · Strategy tree · Plan | Navigation to another page (sidebar, tabs, links inside the page). |
| `stx` | 5 | Collapse Northwind Group · Collapse Sales & Marketing · Collapse Security Operations | Expand / collapse a unit in the tree. |
| `wkv` | 4 | Tree · Chart · Matrix | View switch inside the page. |
| `cbx` | 1 | Minimize Strategy tree | Collapse / expand a box (overview or content box); remembered per person. |

## Parity check

- [x] Layout and look match the screenshot at 1440 × 1000
- [x] Every action above exists and does the same thing
- [x] Clicking an item highlights it and opens the drawer (where the prototype does)
- [x] Overview box: charts, collapse and double size (where the prototype has them)
- [x] Differences on purpose are written in docs/decisions.md
