# Home › Organization

- **App route:** `/[org]/home?tab=organization`
- **Prototype:** open `reference/prototype.html`, then in the console run `__x("S.view='dorg';render()")` (or navigate there).
- **Prototype title:** Northwind Group
- **Target screenshot:** `reference/mockups/parity/home-tab-organization.png`

## Interactions to match

Every clickable thing on the prototype page, by action. Each must exist and behave the same in the app.

| Action | Count | Examples | What it does |
| --- | --- | --- | --- |
| `msel` | 37 | German revenueOff track · 38 % · Germany 90-day planDelayed · 45 % · DACH pipeline valueKPI off track | Select an item in a list: it is highlighted and its content opens next to the list or in the drawer. |
| `view` | 21 | My dashboard · Inbox 9 · Goals | Navigation to another page (sidebar, tabs, links inside the page). |
| `decgo` | 10 | Decide: Offer a relocation package (up t · Decide: Approve 2027 budget frame of € 9 · Offer a relocation package (up to € 10 k | Read the prototype handler for data-a="decgo" |
| `hdtab` | 6 | Overview · Key results · KPIs | Tabs inside a home box. |
| `dunit` | 5 | Sales & MarketingFunctionMO Marta O.1403 · Security OperationsFunctionSO Samuel O.1 · Operations & DeliveryFunctionLV Lena V.7 | Read the prototype handler for data-a="dunit" |
| `pfgo` | 4 | Win mid-market managed services5 objecti · Security at the core3 objectives · Samue · One European operating model3 objectives | Read the prototype handler for data-a="pfgo" |
| `spgo` | 3 | Growth DACH · Sprint 23 · SOC Engineering · Sprint 9 · Tor · Focus week 49 | Read the prototype handler for data-a="spgo" |
| `wsgo` | 3 | DEGermany market entryAt risk8/25 items · SASOC automation programmeOn track4/13 i · CFCareer framework v1On track1/4 items | Read the prototype handler for data-a="wsgo" |
| `mgo` | 3 | Replanning — Q1 2027 OKRs and budgetTue  · Board review — 2027 budget approvalThu 1 · Management review — DecemberTue 15 Dec | Read the prototype handler for data-a="mgo" |
| `actdone` | 3 | Complete Bring a 90-day Germany recovery · Complete Approve LinkedIn Recruiter seat · Complete Decide on partner margin guardr | Complete an action from the list. |
| `act2task` | 3 | Track it as a work item in My work | Read the prototype handler for data-a="act2task" |
| `cbx` | 2 | Hide overview · Minimize dashboard | Collapse / expand a box (overview or content box); remembered per person. |
| `cbx2` | 1 | Double size overview | Double size overview: a second row of statistics, urgent tasks and key information. |

## Parity check

- [x] Layout and look match the screenshot at 1440 × 1000
- [x] Every action above exists and does the same thing
- [x] Clicking an item highlights it and opens the drawer (where the prototype does)
- [x] Overview box: charts, collapse and double size (where the prototype has them)
- [x] Differences on purpose are written in docs/decisions.md
