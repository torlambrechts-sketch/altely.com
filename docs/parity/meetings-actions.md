# Meetings › Actions & decisions

- **App route:** `/[org]/meetings/actions`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='mactions';render()")` (or navigate there).
- **Prototype title:** Actions & decisions
- **Target screenshot:** `reference/mockups/parity/meetings-actions.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `vote` | 12 | 👍 For · 👎 Against · Abstain | Read the prototype handler for data-a="vote" |
| `decfin` | 12 | Approve · Reject · Defer | Read the prototype handler for data-a="decfin" |
| `msel` | 8 | Approve LinkedIn Recruiter seat for the  · Decide on partner margin guardrails for  · Bring a 90-day Germany recovery plan to  | Select an item in a list: it is highlighted and its content opens next to the list or in the drawer. |
| `ovf` | 7 | Open: 3 · Overdue: 1 · Done: 1 | Overview number or status that filters the list below. |
| `view` | 6 | Meetings · Issues · Notes | Navigation to another page (sidebar, tabs, links inside the page). |
| `actdone` | 3 | Complete Approve LinkedIn Recruiter seat · Complete Decide on partner margin guardr · Complete Bring a 90-day Germany recovery | Complete an action from the list. |
| `act2task` | 3 | Track it as a work item in My work | Read the prototype handler for data-a="act2task" |
| `cbx` | 2 | Hide overview · Minimize Actions & decisions | Collapse / expand a box (overview or content box); remembered per person. |
| `outnew` | 1 | + New ▾ | Read the prototype handler for data-a="outnew" |

## Parity check

- [x] Layout and look match the screenshot at 1440 × 1000
- [x] Every action above exists and does the same thing
- [x] Clicking an item highlights it and opens the drawer (where the prototype does)
- [x] Overview box: charts, collapse and double size (where the prototype has them)
- [x] Differences on purpose are written in docs/decisions.md
