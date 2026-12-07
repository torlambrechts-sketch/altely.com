# Home › Department

- **App route:** `/[org]/home?tab=department`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='ddept';render()")` (or navigate there).
- **Prototype title:** Sales & Marketing
- **Target screenshot:** `reference/mockups/parity/home-tab-department.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `msel` | 31 | German revenueOff track · 38 % · Germany 90-day planDelayed · 45 % · DACH pipeline valueKPI off track | Select an item in a list: it is highlighted and its content opens next to the list or in the drawer. |
| `view` | 21 | My dashboard · Inbox 9 · Goals | Navigation to another page (sidebar, tabs, links inside the page). |
| `osel` | 6 | Open Marta O. · Open Paul W. · Open Emma B. | Read the prototype handler for data-a="osel" |
| `ddeptset` | 5 | Sales & Marketing · Security Operations · Operations & Delivery | Read the prototype handler for data-a="ddeptset" |
| `hdtab` | 5 | Overview · Key results · KPIs | Tabs inside a home box. |
| `decgo` | 4 | Decide: Offer a relocation package (up t · Decide: Approve 2027 budget frame of € 9 · Offer a relocation package (up to € 10 k | Read the prototype handler for data-a="decgo" |
| `actdone` | 3 | Complete Bring a 90-day Germany recovery · Complete Approve LinkedIn Recruiter seat · Complete Decide on partner margin guardr | Complete an action from the list. |
| `act2task` | 3 | Track it as a work item in My work | Read the prototype handler for data-a="act2task" |
| `dunit` | 3 | Northwind Germany GmbHEntityPW Paul W.95 · Partner channelTeamEB Emma B.1239%240Off · Growth DACHTeamPW Paul W.938%6200Off tra | Read the prototype handler for data-a="dunit" |
| `cbx` | 2 | Hide overview · Minimize dashboard | Collapse / expand a box (overview or content box); remembered per person. |
| `wsgo` | 2 | DEGermany market entryAt risk8/25 items · CFCareer framework v1On track1/4 items | Read the prototype handler for data-a="wsgo" |
| `cbx2` | 1 | Double size overview | Double size overview: a second row of statistics, urgent tasks and key information. |
| `mgo` | 1 | Board review — 2027 budget approvalThu 1 | Read the prototype handler for data-a="mgo" |
| `spgo` | 1 | Growth DACH · Sprint 23 | Read the prototype handler for data-a="spgo" |

## Parity check

- [ ] Layout and look match the screenshot at 1440 × 1000
- [ ] Every action above exists and does the same thing
- [ ] Clicking an item highlights it and opens the drawer (where the prototype does)
- [ ] Overview box: charts, collapse and double size (where the prototype has them)
- [ ] Differences on purpose are written in docs/decisions.md
