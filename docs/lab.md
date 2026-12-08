# Lab › Planner (experimental)

A new main-menu area, **Lab** (sparkles icon), for trying features before they replace existing pages. Its first page is **Planner** (`/[org]/lab/planner`). It is one standard view for the whole strategy, with three jobs: see everything, edit it inline, and compare and plan.

## One view, six ways to show it
The content box has the shared ViewSwitch with six views: Columns, Outline, List, Kanban, Timeline and Map. The filter line sits under it and contains:
- search
- **Start with**: pillars, departments, objectives or initiatives
- **Unit**: the company, a department or a team (with "Start with: departments", "All departments" shows every department)
- **Key results** and **Tasks** switches
- the Filter menu, which holds **Compare with**

All of it switches on the client and is kept in the URL: `?view= &start= &unit= &compare= &level=`.

| View | What it does |
|---|---|
| Columns | Pick in one column; its children fill the next one. The first column is whatever "Start with" is. Each column has + buttons for what can go there, names are edited in place, and owners can be changed. |
| Columns, starting with initiatives | Becomes a task planner: the initiatives on the left, then their tasks in **Next week**, **Next 90 days**, **Next 180 days** and **Not scheduled** (overdue tasks in red). Dragging a task to another horizon sets its due date; + Task in a horizon adds a task with that date. |
| Outline | The whole tree (OutlineTree) with owner, status, progress and due date, all editable. Every row has + child buttons and delete. |
| List | One level (objectives, key results, initiatives or tasks) as a sortable DataTable, with the item it sits under and its unit. |
| Kanban | Key results by status, initiatives by initiative status, tasks by task status. Dragging a card changes its status. |
| Timeline | The tree against the calendar. Dragging moves objectives, initiatives and tasks; key-result targets show as diamonds. |
| Map | The tree as cards left to right (MapCanvas). Initiatives start folded; selecting a card keeps its line bright. |

**Compare** (Filter › Compare with) shows a box above the view. It puts two strategies side by side: the selected unit (or the company) and another unit. Between them are the company objectives both support, and the links between their objectives (`dependencies`).

## Navy box: plan at a glance
- Six level tiles: Pillars, Objectives, Key results, Initiatives, Tasks, Milestones. Each has an icon, its count, what needs attention (pillars with objectives, objectives without key results, average key-result progress and how many are at risk or off track, initiatives off track or at risk, overdue and undated tasks, the next milestone) and a status bar.
- Milestones are key-result targets at their objective's due date (no milestones table yet); the tile counts those due from today on.
- Clicking a tile shows that level in the view below: Pillars → Columns from pillars, Objectives → Outline, Key results → Kanban of key results, Initiatives → Columns from initiatives, Tasks → Outline of tasks, Milestones → Timeline.
- A tile's + opens a short form under the tiles (one at a time): Name, where it goes (pillar / objective / initiative), Owner, and Start / Due, or From / Target for key results, or Unit / Due for objectives. Create, or Create and add another; Esc closes. Every create shows a toast with Undo.
- Below the tiles there are three panels: Needs you now (top three, one action each), Most loaded people (open tasks, late ones marked) and Pillars (progress). Double size adds the full Needs you now list.

## Needs you now (navy box)
- The page's navy overview box (the same PageHeader box as Strategy › Plan, with hide/show and double size) is **Needs you now**: what is waiting on someone, grouped by the person who has to act, people with the most blocking items first.
- Kinds and their one action: **Overdue** task → Move to next week; **Due today** → Open; **Check-in** (key result at risk or off track, no check-in for 14 days) → Check in (opens it); **Decision** (a "depends on" / "needs input" link with no or a past review date, with the owner of the strategy depended on) → Agree a date (review in a week); **No owner** → Assign….
- Chips: Everyone, Mine, and my unit (or the department with most items). Normal size shows five people and three items each; double size shows everything. Summary in the heading: items · people · overdue.
- Rules in `lib/domain/labNeeds.ts` (tested); the box in `components/betelos/lab/NeedsYou.tsx`.

## Headings
- The first column's Start-with heading looks like the other column headings (icon, bold title, count, a small ▾ and a second line) instead of a boxed button.
- Outline: expand / collapse all is a small button in the Name header (OutlineTree `branchesInHeader`), not a Branches row above the table. Plan keeps its Branches menu (prototype).

## Drag and drop with Edit off
- Dragging (task planner, Kanban, Timeline) changes data only with **Edit** on. With Edit off it used to do nothing (or open the item), which looked broken. Now, for people who may edit, cards and bars can always be picked up; a drop with Edit off moves nothing and shows "Moving items needs Edit" with a **Turn on Edit** button.

## Simplified (Tor)
- The navy overview bar and the purpose tiles (plan · align · execute · review) are gone for now.
- **List is merged into Outline**: one tree table with a **Unit** column; **Start with** picks the starting point — pillars, departments, objectives, initiatives or **tasks** (one flat list of tasks). Kanban keeps its Level.
- Every filter on the line is a dropdown menu like Start with (label, value, ▾; each choice described): Columns (task planner, before Unit), Start with (outside Columns), Unit, Level (Kanban), Compare, and the heat map's Rows, Columns and Department. No Filter menu any more. This is FilterBar's `menu` option, so other pages keep their plain selects.
- Task planner: Done folds to a narrow strip with its count (click to open); column titles stay on one line; + Task sits at the bottom of each column.
- Read-only date cells show the date as text (or —) instead of an empty date field.

## Task planner columns
- Starting with initiatives, a **Columns:** menu (like the Start-with menu) chooses what the columns show: **Week · 90 · 180 days**, **Weeks** (this week, next week, the week after; Monday to Sunday), **30 days** (next 30, 31–60, 61–90), **Quarters** (this and next calendar quarter) or **Status** (to do, in progress, in review, blocked, done). Kept in the URL (`?scale=`).
- Time scales add **Overdue** and **Later** (only when they hold something), **Not scheduled** and **Done**, so every task of the initiative has a column — before, done tasks were hidden and overdue ones sat in Next week.
- Dragging a task into a date column sets its due date to the column's last day (a done task opens again); into Done or a status column it sets the status. + Task in a column gets that column's date. "Who is doing it" counts open tasks per person for the date columns shown.
- Rules in `buckets()` in `lib/domain/lab.ts`, tested in `lab.test.ts`.

## Heat map
- A seventh view, **Heat map** (first in the switch; Columns stays the default). Its filter line has **Rows**, **Columns**, **Department** and Edit.
- Rows: **Pillars** (cells list objectives), **Objectives** (company objectives; cells list the initiatives that ladder up to each, from the company and from the units' supporting objectives) or **Initiatives** (cells list their tasks).
- Columns: **Departments** (a team's item sits in its department), **Units and teams** (org-chart order) or **Owners**. Tasks sit in their owner's home unit or department (primary membership); with no owner, in the company column.
- **Department** keeps the company and that department (with Units, its teams too); for objective and initiative rows it keeps rows with something there.
- Cells are tinted by the worst status among their items, show a count, fold after five items (+ n more), and open an item in the drawer on click. Empty cells are striped. With Edit on, + in a cell adds there: an objective for that pillar and unit (or owner), an initiative under that unit's objective for that company objective, a task for that initiative (owned by the column's person).
- Rules in `lib/domain/labHeat.ts` (tested in `labHeat.test.ts`); the grid extends the shared heat map (`HeatGrid` template, `HeatRow`, `HeatName`, new `HeatListCell`).

## All units
- **All units** switch on the filter line (`?all=1`; not with "Start with: departments", which already lists them). The company's and every unit's objectives — with their key results, initiatives and tasks — show in the same columns, in org-chart order (each department followed by its teams and countries).
- In Columns and the task planner, cards are boxed by unit; the box is headed by the unit's name and drawn in its department's colour (categorical tokens; the company is navy; teams and countries take their department's colour). A key above the view lists the colours. Outline and Kanban tag objectives with their unit; Map shows the unit in the card's kicker; List already has a Unit column.
- While All units is on, the Unit picker steps aside, and + Objective asks which unit the new objective belongs to (the company by default).
- Start with sits in the Filter menu outside Columns, so the filter line stays one row.

## PV1 look and the Edit switch
- **Purpose tiles** above the view (I want to plan · align · execute · review), shared component `PurposeTiles`: plan opens Columns, align opens Compare with another department, execute starts with initiatives (task planner), review opens List with key results.
- **Columns** follow PV1: one column per level (pillars or departments → objectives → key results → initiatives → tasks), headers with an icon, count and +; the first column's header is the **Start with** menu, each choice showing the chain it leads to; the selected card is navy with a chevron; objectives show ↑ what they support and their link count.
- **Edit** switch on the filter line, off by default and only for people who may edit (`?edit=1`). Off: read-only (no fields, +, delete or drag). On: the key hints row, + opens a composer (name, owner, due, supports; Enter saves, Esc cancels), double-click renames, N adds in the focused column, ⌥L links the selected objective to another strategy.
- Under the columns, the selected objective's **links strip**: what it supports in the company strategy and each link to another unit, with + Link a strategy.
- Level (List, Kanban) moved into the Filter menu; in Columns the Start-with select lives in the first column's header, so the filter line stays one row at 1440 px.

## Review fixes (Claude, PR #22)
- Kanban: moving an initiative to a status other than its calculated one asks for a reason (the same override rule as Plan); before, the move failed silently.
- A new objective lands in the unit picked in **Unit** (or the unit column), always with a pillar, so it is not filed as "run the business" and dropped from the view.
- Outline has + Pillar / + Objective at the top, like Columns.
- Columns shows the selected objective's links to other strategies underneath (PV1); the task planner shows **Who is doing it** per horizon (PV2).
- Screenshots of every view at 1440 × 1000: `reference/mockups/lab/lab-planner-*.png`.

## Code
- `lib/domain/lab.ts`: the tree for each "Start with", search, what can be added where, and the horizons. Tested in `lib/domain/lab.test.ts`.
- `components/betelos/lab/LabPlanner.tsx`: the six views on the shared components:
  - ContentBox, FilterBar, ViewSwitch
  - OutlineTree, DataTable, KanbanBoard, Timeline, MapCanvas
  - the builder kit for editing (Editable, OwnerPick, DateCell, useOps)
- `app/[org]/lab/planner/page.tsx`: the data comes from `plannerVM`, which now also returns each initiative's own status (`raw`) for Kanban.
- Menu: the `lab` module and the `lab.planner` page in `db/seed/product.ts`. Text is under `lab.*` in `ui_strings`.
- e2e tests: `e2e/lab.spec.ts`.

## Next, if it works
1. Replace Strategy › Plan, Builder and Planner with this one view.
2. Let Compare use any two units on every view, not only above it.
3. Show links between strategies as lines on Map.

## Executive brief (Lab › Executive brief, `/lab/brief`)
- Every portfolio (pillar) against plan. Navy box: the four answers.
  - **Are we on track?** Initiatives on plan.
  - **Where is money at risk?** Shortfall of the initiatives more than 10 % under plan.
  - **What needs me?** Open decisions.
  - **What needs a look?** The initiative furthest from plan.
  - Each answer links to the board below or opens the drawer.
- Board (one ContentBox) with three views:
  - **Brief:** spend against plan by month (plan, then actual; red when more than 10 % over), initiative health (on plan / watch / at risk), and the portfolio agent's read with links.
  - **Portfolios:** pillars and their initiatives, actual / plan to date, % of plan, status. Money filter: under / over / on plan. Search.
  - **Decisions:** open decisions with votes, Approve / Reject (toast with Undo).
- Money lives in `initiative_spend` (k€ per initiative per month: plan, and actual once reported). "Actuals through" is the last month with actuals. Rules (tested) are in `lib/domain/brief.ts`:
  - On plan: within 10 % of plan to date.
  - At risk: more than 50 % under or 20 % over plan.
  - Watch: anything else.
- Portfolios list: each portfolio (pillar) and its initiatives sit in their own card (OutlineTree `grouped`). The card that holds the selection has a navy border. Clicking a **portfolio row selects the whole group**: the side window sums it up. Outcomes shows all key results under it, Money shows its spend, and Plan shows its owner, progress and initiatives. "Open portfolio" opens the drawer.
- In Portfolios, clicking an initiative highlights it and shows a **side window** beside the list (Tor's mockup). The navy box's "Open the detail" and the read's chips go there too (`?view=portfolios&pick=initiative:<id>` or `pick=pillar:<id>`). × closes it. It has three tabs: **Outcomes** (also in the item drawer for initiatives), **Money** and **Plan** (details and tasks). "Open initiative" opens the full item drawer. Outcomes shows:
  - the key results it moves, with their trend and the initiative's share of the movement (its share of the year's plan among the initiatives moving that key result);
  - next milestones (from its workspaces, else its next open tasks with a due date);
  - what it needs and what it feeds.
  - **Money** shows actual, plan to date, plan for the year and plan vs actual per month.
- The agent's read is rule-based, worked out from the data (docs/hardcoded.md). Tor dropped "Ask the portfolio agent" (header button and ready-made questions).
