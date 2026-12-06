# Betelos — Heat map handoff for Claude Code

Plan › Heat map shows every initiative, task and KPI against the departments that carry them, with status in every cell. Build it as one more view of the Plan.

Source: the doc "Betelos — Heat map handoff for Claude Code" (6 Dec 2026). The working version is in `reference/prototype.html` under Strategy › Plan › Heat map.

## How to use this handoff

The heat map reads objectives, key results, initiatives, tasks, KPIs, check-ins and the org tree, which waves 1–3 created. Paste this prompt into Claude Code:

```markdown
Read docs/heatmap.md in full and open reference/prototype.html at Strategy › Plan › Heat map.
Plan and build the Plan › Heat map view: the four row modes (Initiatives and tasks, Initiatives
only, Tasks only, KPIs), department columns that follow the unit switch, the health column, and
the Objective and Pillar filters on the same line as search. Match the prototype functions vHeat,
hmRows, hmIniCell, hmTaskCell, hmKpiRows, hmHealthIni and hmBar. Put the status rules in
lib/domain with unit tests. Show me the plan first, then build it in small PRs. All acceptance
tests in docs/heatmap.md must pass.
```

## What the view is

Heat map is the seventh option in the Plan view switch, after Outline, List, Kanban, Timeline, Columns and Map. It sits in the same Plan box, under the navy overview box, and answers one question: who carries what, and how is it going.

| Rows mode | Each row | Department cell shows | Last column shows |
| --- | --- | --- | --- |
| Initiatives and tasks (default) | An initiative; open it to see its tasks underneath | Initiative row: that department's task count and whether it owns it, with late, done or next due date. Task row: the status and who does it | Initiative: status, progress bar, latest check-in note, next step. Task: due date, or days late |
| Initiatives only | An initiative, closed | As above | As above |
| Tasks only | A task, with its initiative named | Status and who does it | Due date or days late |
| KPIs | A KPI | Latest value and % of target, in the owning department only | Status, value against target, change since last week, last update, what it drives |

Rows are grouped under a pillar header (Pillar badge, name, progress). Initiatives that are at risk, off track or late open by default; on track and completed ones stay closed. Each person can open and close rows; this is view state, not data.

### Filters

One filter bar, with the filters on the same line as search:

- **Search** matches initiative, task and KPI names and owner names. An initiative stays visible when one of its tasks matches.
- **Rows**: Initiatives and tasks · Initiatives only · Tasks only · KPIs.
- **Objective**: All objectives, or one. In KPI mode it keeps the KPIs linked to that objective.
- **Pillar**: All pillars, or one. Reuse the existing pillar filter.

### Interactions

- Click a name or a cell to open that initiative, task or KPI in the existing detail drawer.
- Click a department name in the header to switch the unit at the top to that department. The columns then become its teams.
- No checkboxes in the heat map. Tasks are completed in their drawer or in My work.

## Layout

```
Initiative / task        | Department A   | Department B | Department C   | Health and latest update
-------------------------+----------------+--------------+----------------+---------------------------
Pillar header · name · progress
▾ Initiative name        | 11 tasks       | (striped)    | 4 tasks        | [Off track] ████░░ 45 %
  Owner · objective      | Owner · 2 late |              | 1 done         | Latest check-in · Next step
    Task name            | Late           | (striped)    | (striped)      | 5 days late · was due 26 Nov
    Owner                | who does it    |              |                |
    Task name            | (striped)      | (striped)    | On track       | Due 8 Dec
```

One column per department, or per team when a department is chosen. Cell colour = worst task. Striped = no part. The same grid serves every Rows mode; in KPI mode the name column holds KPIs and only the owning department's cell is filled.

## Data and rules

The heat map writes nothing. It reads the existing tables, and its status rules go in `lib/domain/heatmap.ts` as pure functions with unit tests.

### Status per item

| Item | Status | Rule (TODAY = the org's current date) |
| --- | --- | --- |
| Initiative | Completed | `status = Completed` |
| Initiative | Off track / At risk | The latest check-in since the initiative started says off or at risk |
| Initiative | From its status | Delayed → Off track · Under review → At risk · Not started → Not started · In progress → On track |
| Task | Completed | `done = true` |
| Task | Off track | Task status is Blocked |
| Task | Late | Not done and `due < TODAY` |
| Task | On track | In progress, or due within 14 days |
| Task | Not started | Everything else, including tasks with no due date |
| KPI | On track / At risk / Off track | The existing KPI rule, `kpiSt`: target and tolerance band, direction up or down |

Severity order, best to worst: Completed · On track · Not started · At risk · Late · Off track. Late uses the Off track colours with the word Late.

### Columns

- Company scope: one column per department (org units of type Function).
- Department or team scope: one column per child unit, or the unit itself when it has none.
- People in a column: the unit's members plus its lead, including every unit below it (`unitPeople`).

### Initiative × department cell

1. Take the initiative's tasks whose owner is in the column's people. Note whether the initiative owner is in the column too.
2. Neither → hatched cell, no part.
3. Cell status: any Late task → Late. All tasks done → Completed. Any task on track → On track. Otherwise Not started.
4. If the department owns the initiative, the cell takes the worse of step 3 and the initiative's own status; a completed initiative makes it Completed.
5. Top line: N task(s), or Owner when the department owns it but has no tasks. Second line: Owner · then the first of: n late · all done · n done · next due date · on plan.

### Task × department cell

Only the column that holds the task owner gets a cell: status word (Late, Done, On track, Not started) and the owner's avatar and name. All other columns are hatched.

### KPI × department cell

Only the column that holds the KPI owner gets a cell: latest value, % of target (`kpiAtt`), coloured by KPI status. KPIs are grouped by the pillar they link to (`kpiPil`); KPIs with no pillar go in a last group, Not linked to a pillar. Change since last week = latest value minus the value one week earlier. A change under 0.5 % of the target counts as no change. The arrow is green when it moves the right way for the KPI's direction.

### Sorting

- Pillars in plan order, then initiatives in plan order inside each pillar.
- Tasks under an initiative: Late, Off track, At risk, On track, Not started, Completed; then by due date, no due date last.
- KPIs inside a pillar: Off track, At risk, On track.

## Components and styles

Build it from the existing components; add only `HeatGrid`, `HeatCell` and `HealthCell`. Font is Source Sans 3, as everywhere else.

| Part | Reuse | Notes |
| --- | --- | --- |
| View switch | `ViewSwitch` in the Plan box | Add Heat map as the 7th option |
| Filter bar | `FilterBar` | Search plus Rows, Objective, Pillar on one line |
| Badges | `TypeBadge` (pillar, initiative, KPI) | Pillar header row and the first header cell |
| Status | `StatusPill` with dot | Health column; label Late on Off track colours |
| Owners | `Avatar` with the person's colour | 16–20 px in cells and under names |
| Progress | `ProgressBar` (6 px, rounded) | Coloured by status |
| Grid | New `HeatGrid` | CSS grid: name `minmax(250px, 1.9fr)` · each unit `minmax(84px, 1fr)` · health `minmax(180px, 1.3fr)` · gap 8 px · row divider `#EDEFF4` |
| Cell | New `HeatCell` (a button) | Radius 8 · 1 px border in the status dot colour at 27 % opacity · background = status background · padding 7–9 px · min height 50 px (initiative), 40 px (task) · line 1 bold 12.5 px with dot · line 2 12.5 px `#2A3156` · hover shadow |
| No part | `HeatCell` empty state | Diagonal stripes `#F7F8FB` / `#EEF1F7` at 135°, radius 8; 55 % opacity on task rows |
| Health | New `HealthCell` | Pill, progress bar with %, check-in note clamped to 2 lines, Next: line |

Status colours (existing `KSC` tokens):

| Status | Background | Text | Dot and border |
| --- | --- | --- | --- |
| On track | `#E3F5EC` | `#0E5E39` | `#15803D` |
| At risk | `#FFF3DC` | `#8A4B07` | `#D97706` |
| Off track and Late | `#FDE7EA` | `#9F1D33` | `#DC2645` |
| Completed | `#E6EEFF` | `#00005E` | `#1F3FD1` |
| Not started | `#EEF1F7` | `#4A5272` | `#94A3B8` |

Accessibility: every cell is a button whose name reads its item, column and status. Status is never shown by colour alone: there is always a word or the dot plus a word. The legend under the grid names every colour and the striped no-part cell.

## Acceptance criteria and tests

Run against the Northwind seed, at 1440 × 1000, with TODAY = 1 Dec 2026.

| # | When | Then |
| --- | --- | --- |
| 1 | Plan › Heat map opens | Five department columns, 10 initiatives under 4 pillar headers, legend below |
| 2 | Look at Germany 90-day plan | Open by default (Off track); Sales & Marketing cell reads Owner, in Off track colours; Security Operations and Operations & Delivery are striped |
| 3 | Look at Managed bundle pricing | Closed by default; health shows Completed and 100 % |
| 4 | A task is past its due date and not done | Its cell says Late; the last column says how many days late; it is listed first under its initiative |
| 5 | A task's owner is in no department (Tor L.) | All its unit cells are striped |
| 6 | Rows = Initiatives only | No task rows, and no open/close arrows |
| 7 | Rows = Tasks only, Objective = Grow managed-services revenue in DACH | Only that objective's tasks, each naming its initiative |
| 8 | Rows = KPIs | 12 KPIs grouped by pillar, off track first; only the owning department's cell is filled; the last column shows value / target and the weekly change |
| 9 | Rows = KPIs, Objective = o1 | Only KPIs linked to o1 |
| 10 | Search for Hanna | Only rows where Hanna S. owns the item or a task under it; initiatives with no matching task are hidden |
| 11 | Click Sales & Marketing in the header | The unit switch changes to Sales & Marketing and the columns become its teams |
| 12 | Click any cell | The detail drawer opens for that initiative, task or KPI |
| 13 | Mark a task done in its drawer | Back in the heat map, its cell is Completed and the initiative cell recounts without a reload |
| 14 | Keyboard only | Tab reaches every cell and arrow; Enter opens; focus ring visible |

Unit tests in `lib/domain/heatmap.test.ts`: every row of the status table; the five-step cell rule (including owner but no tasks, and a completed initiative); the KPI change threshold and direction; column choice for company, department and team scope. Also on every PR: an axe scan with no serious issues, and a Playwright screenshot of each Rows mode.

## Open questions

Build around these and ask Tor before deciding.

- **Seed membership.** Sales & Marketing includes Ida L. and Hanna S., so their tasks show both there and in People & Culture or Finance. Should a person count in only their home department?
- **No department.** Tasks owned by someone in no department (the CEO) show a fully striped row. Add a Company or Unassigned column, or leave it?
- **Wider than five columns.** A group with eight or more departments needs horizontal scroll with a fixed name column, or a column picker. Which?
- **Export.** Should the heat map export to the board pack as an image or a table?
