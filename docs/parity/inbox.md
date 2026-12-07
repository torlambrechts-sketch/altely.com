# Home › Inbox

- **App route:** `/[org]/inbox`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='inbox';render()")` (or navigate there).
- **Prototype title:** Inbox
- **Target screenshot:** `reference/mockups/parity/inbox.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `ibopen` | 21 | Lena V.MentionMeeting · Management revie · Reply · Paul W.ReplyInitiative · Germany 90-day  | Read the prototype handler for data-a="ibopen" |
| `ibread` | 11 | Mark read | Read the prototype handler for data-a="ibread" |
| `ovf` | 9 | Mention: 4 · Vote: 3 · Follow: 2 | Overview number or status that filters the list below. |
| `cvconv` | 7 | → Task | Read the prototype handler for data-a="cvconv" |
| `view` | 6 | My dashboard · Inbox 9 · Goals | Navigation to another page (sidebar, tabs, links inside the page). |
| `msel` | 5 | Can we add 10 minutes on the shared tool · Thanks — I will bring the updated plan a · @Tor L. pipeline numbers for November ar | Select an item in a list: it is highlighted and its content opens next to the list or in the drawer. |
| `wkv` | 3 | By day · By item · By type | View switch inside the page. |
| `cbx` | 2 | Hide overview · Minimize Inbox | Collapse / expand a box (overview or content box); remembered per person. |
| `ibreadall` | 1 | Mark all read | Read the prototype handler for data-a="ibreadall" |

## Parity check

- [x] Layout and look match the screenshot at 1440 × 1000 (app: `e2e/screenshots/parity/inbox.png`)
- [x] Every action above exists and does the same thing: `ibopen` (opens the item in the drawer, a meeting page, or the vote for decisions; marks read), `ibread` (read/unread), `ibreadall` (with Undo), `cvconv` (→ Task), `wkv` (By day · By item · By type), `ovf`/filters (Show and Area in the filter menu), `cbx` (hide overview), `msel` (latest unread opens the item), Reply inline
- [x] Clicking an item highlights it and opens the drawer (where the prototype does)
- [x] Overview box: By type, By area, Latest unread; collapse (no double size, as in the prototype)
- [x] Differences on purpose are written in docs/decisions.md
