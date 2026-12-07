# Map › Viewer

- **App route:** `/[org]/map/viewer`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='mview';render()")` (or navigate there).
- **Prototype title:** Strategy viewer
- **Target screenshot:** `reference/mockups/parity/map-viewer.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `view` | 6 | Plans · Objectives · Viewer | Navigation to another page (sidebar, tabs, links inside the page). |
| `new` | 1 | + New objective | Create button (often with a dropdown of item types). |

## Parity check

- [x] Layout and look match the screenshot at 1440 × 1000
- [x] Every action above exists and does the same thing
- [x] Clicking an item highlights it and opens the drawer (where the prototype does)
- [x] Overview box: charts, collapse and double size (where the prototype has them)
- [x] Differences on purpose are written in docs/decisions.md
