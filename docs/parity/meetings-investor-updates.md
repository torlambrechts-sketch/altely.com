# Meetings › Investor updates

- **App route:** `/[org]/meetings/investor-updates`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='invupd';render()")` (or navigate there).
- **Prototype title:** Investor updates
- **Target screenshot:** `reference/mockups/parity/meetings-investor-updates.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `view` | 11 | Meetings · Issues · Notes | Navigation to another page (sidebar, tabs, links inside the page). |
| `iugo` | 3 | December 2026Draft · October 2026Sent 3 Nov · opened by 11 of · September 2026Sent 4 Oct · opened by 12  | Read the prototype handler for data-a="iugo" |
| `cbx` | 1 | Minimize Investor updates | Collapse / expand a box (overview or content box); remembered per person. |
| `iunew` | 1 | + New update | Read the prototype handler for data-a="iunew" |
| `iusend` | 1 | Send to 14 investors | Read the prototype handler for data-a="iusend" |

## Parity check

- [x] Layout and look match the screenshot at 1440 × 1000
- [x] Every action above exists and does the same thing
- [x] Clicking an item highlights it and opens the drawer (where the prototype does)
- [x] Overview box: charts, collapse and double size (where the prototype has them)
- [x] Differences on purpose are written in docs/decisions.md
