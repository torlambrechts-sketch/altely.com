# Fidelity fixes: Plan overview, Plan Map view and the Map module

The Vercel build of Plan and Map does not match the prototype. The data is right, but the maps, the zoom controls, expand/collapse and the overview charts are missing. Fix these four gaps; the target for each is a screenshot in `reference/mockups/fidelity/` plus the named prototype function in `reference/prototype.html`.

Prompt for Claude Code:

```
Read docs/fidelity-plan-map.md in full. Open reference/prototype.html and the screenshots in
reference/mockups/fidelity/. Fix the four gaps in order, one PR each: 1 MapCanvas component,
2 the six Map pages on MapCanvas, 3 the Plan Map view, 4 the Plan overview box. Read the named
prototype function before each PR and match its screenshot at 1440 × 1000. Show me the plan
first. All acceptance tests in docs/fidelity-plan-map.md must pass.
```

## What is wrong today

| Area | Vercel build today | Prototype (target) |
| --- | --- | --- |
| Map › Plans | Table of departments | Drawn tree of unit cards (score, objectives, at risk, % aligned, avatars), connected left to right, on a dotted canvas with zoom controls |
| Map › Objectives | Four text boxes (key results, initiatives, department objectives, blocked by) | Objective web: the chosen objective in the middle, its plan above, measures and actions below, relationships and contributors to the right, labelled connectors, on the canvas |
| Map › Viewer | Table | Four linked columns (objectives → initiatives → tasks → detail); selecting a card highlights its chain and draws connectors |
| Map › Cascade | Kanban columns or an outline | Strategy map from ambition to tasks: ambition → pillars → objectives, left to right, curved connectors, levels you can open and close |
| Map › Contributions | Table | Swimlanes per department with objective cards and arrows showing which objective feeds which |
| Map › Risks | Two tables | Time axis (Oct–Mar) with initiative and task cards placed by date, red "blocks" and "depends on" connectors, Today line |
| Plan view switch | No Map view | Outline · List · Kanban · Timeline · Columns · **Map** · Heat map |
| Plan overview box | Four numbers and pillar bars; collapse only | Check-ins per week (stacked bars), Plan delivered vs expected pace (line), Progress by pillar; header summary "42 % plan delivered · week 9 of 13", collapse and **double size** buttons; double size adds Key numbers, Initiatives by status, Urgent tasks · next 7 days, Most important |

## 1 · MapCanvas (new shared component)

One component used by every map. Prototype: `mShell`, actions `mz`, `mfit`, `m100`, `mfs`, `data-mx` / `data-mpx` (expand and collapse all).

- Dotted grid background, inside a white content box, full width.
- Floating toolbar top right: **Zoom out · zoom % · Zoom in | Fit to screen · Actual size (100 %) · Expand all · Collapse all | Full screen**. Expand all / Collapse all only where the map has levels (Plans, Objectives, Cascade, Plan Map).
- Pan by dragging the background; zoom with the buttons, Ctrl + wheel and pinch. Zoom range 30–200 %; the % label updates.
- Fit to screen on first open. Full screen fills the window; Esc leaves it.
- Remember zoom and expanded levels per person and page (`user_prefs`, like collapsed boxes).
- Cards are the shared node card (type badge, name, owner avatar, progress bar, status pill, unit label on top) — the same card in every map. Connectors are SVG curves with optional label chips ("1 plan", "4 measures", "2 contributors", "blocks", "broken · depends on").
- Keyboard: Tab moves between cards, Enter opens the item, + / − zoom, 0 fits.

## 2 · The six Map pages on MapCanvas

Keep the existing FilterBar on each page (search, Filter, the view controls), then MapCanvas below it. Screenshots: `map-plans.png`, `map-objectives.png`, `map-viewer.png`, `map-cascade.png`, `map-contributions.png`, `map-risks.png`.

| Page | Prototype function | Must show |
| --- | --- | --- |
| Plans | `vMPlans` | Unit cards in an org tree, left to right: score out of 10 (coloured), unit type, objectives, at risk, % aligned, lead and member avatars; expand/collapse a branch; score legend at the bottom |
| Objectives | `vMDrill` | Objective picker in the filter bar; web around the chosen objective: plan above, key results and initiatives below, relationships (KPIs, blockers, dependencies) and contributing objectives to the right, with labelled connectors and counts; click a card to re-centre on it |
| Viewer | `vMView` | Columns Objectives · Initiatives · Tasks · Detail with counts; select a card → its chain is highlighted and the others dim; Detail shows alignment (contributes to, moves this key result, tasks); Clear selection |
| Cascade | `vMap`, `vMapCascade`, `vMapCols` | Ambition → Pillars → Objectives (→ key results → initiatives → tasks when levels are opened), with "6 of 6 levels shown" and a Left to right / Top down switch |
| Contributions | `vMContrib` | One lane per department; objective cards in each lane; arrows from contributing objectives to the objectives they feed |
| Risks | `vMRisk` | Month axis, Today line, initiative and task cards by date, blocks / depends-on connectors in red (broken) or amber (active), count line "1 blocker · 2 broken · 2 dependencies" |

## 3 · Plan › Map view

Prototype: `vPlanner` with `S.plv = 'map'` (`plMap`, `plNodes`, `plMount`). Screenshot: `plan-map.png`.

- Add **Map** to the Plan view switch, between Columns and Heat map.
- MapCanvas with Pillar → Objective → Initiative cards left to right; key results inside the objective card with mini bars.
- "Drag to add" chips above the canvas: + Pillar · + Objective · + Initiative · + Task; drop onto a parent card to create a child; "+ Initiative" ghost button under a selected objective.
- Selecting a card dims the unrelated ones and opens the existing item detail (the same detail the Columns view uses).

## 4 · Plan overview box

Prototype: `planOverview`, `ovCtl`, `ovCtlPlan`, `ovWeekBars`. Screenshots: `plan-overview.png` (normal), `plan-overview-double.png` (double size).

- Header right side: summary text "42 % plan delivered · week 9 of 13", then **collapse** (chevron) and **double size** (the four-corner icon) buttons. Both choices are remembered per person (`user_prefs`).
- Normal size, three charts in one navy row: **Check-ins per week** (stacked bars: on track, at risk, off track, last 9 weeks), **Plan delivered** (actual line vs dashed expected pace, "27 points behind pace"), **Progress by pillar** (bars + %). Clicking a status or a pillar filters the plan below.
- Double size adds a second row: **Key numbers** (objectives, key results on track, initiatives delayed, tasks overdue, high risks, decisions to vote), **Initiatives by status** (bars), **Urgent tasks · next 7 days** (top 5 + "n more"), **Most important** (top risks and decisions + "n more").
- Build it as a reusable `OverviewBox` with chart slots, so other pages (rule 6 and 9 in docs/handover.md) can use the same box.

## Acceptance criteria

Northwind seed, 1440 × 1000, TODAY = 1 Dec 2026. Compare each page side by side with its screenshot.

| # | When | Then |
| --- | --- | --- |
| 1 | Open any Map page | Dotted canvas with the toolbar (− % + · fit · 100 % · full screen); the map fits the screen |
| 2 | Click + three times, then Fit | Zoom label goes up 10 % per click; Fit brings the whole map back into view |
| 3 | Full screen, then Esc | The canvas fills the window; Esc returns to the page |
| 4 | Map › Plans, Collapse all, then Expand all | Only Northwind Group shows, then every unit card |
| 5 | Map › Objectives, pick "Grow managed-services revenue in DACH" | It sits in the middle; German revenue and Partner-sourced pipeline below as measures; Germany 90-day plan and Partner program DACH as actions; the blocker shown to the right with a "Blocks this" label |
| 6 | Click a card in the Objectives web | The web re-centres on that item |
| 7 | Map › Viewer, select Germany 90-day plan | Its objective and its 12 tasks stay bright, the rest dim; Detail shows its alignment; Clear selection resets |
| 8 | Map › Risks | Cards placed on the month axis; the Today line at 1 Dec; red dashed "broken · depends on" connectors |
| 9 | Plan view switch | Shows Map; choosing it shows the planner map with Drag to add chips |
| 10 | Plan overview, click the double-size button | The second row appears; reloading the page keeps it double size |
| 11 | Plan overview, collapse | Only the header with the summary text stays; reload keeps it collapsed |
| 12 | Leave Map and come back | Zoom and expanded levels are as you left them |

## Rules to keep

- Reuse `ContentBox`, `FilterBar`, `TypeChip`, `StatusPill`, `PersonAvatar`, `ProgressBar`. The new shared pieces are `MapCanvas`, `MapNode` and `OverviewBox`; every map uses them.
- All labels from `ui_strings`; no hard-coded text or colours.
- Add a line to `docs/decisions.md` for anything that differs from the prototype on purpose.
