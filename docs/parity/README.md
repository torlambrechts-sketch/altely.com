# Prototype parity

The Vercel build follows the data and the page list, but many pages do not look or behave like the prototype: rows do not highlight when clicked, items open in a modal instead of the side drawer, view switches are dropdowns, maps are tables, overview boxes have no charts. This folder turns the prototype into a checklist so every page can be brought to parity, one page at a time.

## What is here

- `docs/parity/<page>.md`: one checklist per page: the app route, how to open the same page in the prototype, the target screenshot, and **every clickable thing on the prototype page** (taken from the prototype's `data-a` actions) with what it does.
- `reference/mockups/parity/<page>.png`: the prototype page at 1440 × 1000, full height. `<page>-open.png`: the same page after clicking the first item (row highlighted, drawer open).
- `docs/parity/pages.json`: the list of pages, used by `scripts/parity-shots.mts`.
- `scripts/parity-shots.mts`: takes screenshots of the running app at the same routes into `parity-out/`, so each page can be compared side by side with its target.
- `docs/fidelity-plan-map.md`: the detailed spec for the biggest gaps (map canvas, the six Map pages, the Plan Map view, the Plan overview box).

## Rules that changed (from Tor, 6 Dec 2026)

1. **The prototype wins.** For look and behaviour, `reference/prototype.html` is the source of truth. When a rule in CLAUDE.md or docs/handover.md would make a page differ from the prototype, follow the prototype and write it in docs/decisions.md.
2. **Item detail drawer.** Clicking an item (row, card, name, cell) highlights it and opens its detail drawer, sliding in from the right over the page, as in the prototype (`S.sel`, `S.drawer`): type badge and status, title, tabs (Overview, children, …), details with Edit, children lists, progress vs pace, activity, actions in the header (map, edit, full size, close). Esc or × closes it. This replaces "items open in the app's one Modal". "No right-hand sidebar" still means no permanent column of side content; the drawer is not a sidebar.
3. **View switches are segmented buttons** with the navy outline, as in the prototype (Plan: Outline · List · Kanban · Timeline · Columns · Map · Heat map). Dropdowns stay for filters.
4. **Overview boxes** have the prototype's charts, a summary in the header, collapse and double size (`ovCtl`).

## How to work through it

For each page, one PR:

1. Read the page's checklist and open the same page in the prototype. Click every action listed and note what happens.
2. Run the app and `npx tsx scripts/parity-shots.mts <page>`; compare `parity-out/<page>.png` with `reference/mockups/parity/<page>.png`.
3. Fix the differences with shared components (drawer, map canvas, overview box, view switch) rather than one-offs.
4. Tick every box in the checklist, attach both screenshots to the PR.

Build the shared pieces first, because most pages need them: **ItemDrawer + row/card selection**, **ViewSwitch (segmented)**, **OverviewBox (charts, collapse, double size)**, **MapCanvas** (see docs/fidelity-plan-map.md).

## Prompt for Claude Code

```
Read docs/parity/README.md and docs/fidelity-plan-map.md. First build the shared pieces in one PR each:
1 ItemDrawer with row/card selection (prototype S.sel / S.drawer, see reference/mockups/parity/strategy-plan-open.png),
2 segmented ViewSwitch everywhere a page switches views, 3 OverviewBox with charts, collapse and double size,
4 MapCanvas. Then take the pages in docs/parity/pages.json in order, one PR per page: open the same page in
reference/prototype.html, match the screenshot and every action in its checklist, run scripts/parity-shots.mts
and attach both screenshots. Update CLAUDE.md and docs/decisions.md with the rule changes in docs/parity/README.md.
Show me the plan first.
```

## Pages

| Page | App route | Checklist | Actions in the prototype |
| --- | --- | --- | --- |
| Inbox | `/[org]/inbox` | [checklist](inbox.md) | 9 |
| My goals | `/[org]/goals` | [checklist](goals.md) | 7 |
| My dashboard | `/[org]/home` | [checklist](home.md) | 10 |
| Team | `/[org]/home?tab=team` | [checklist](home-tab-team.md) | 9 |
| Department | `/[org]/home?tab=department` | [checklist](home-tab-department.md) | 14 |
| Organization | `/[org]/home?tab=organization` | [checklist](home-tab-organization.md) | 13 |
| Strategy foundation | `/[org]/strategy/foundation` | [checklist](strategy-foundation.md) | 11 |
| Strategy map | `/[org]/map/cascade` | [checklist](map-cascade.md) | 10 |
| Check-ins | `/[org]/strategy/check-ins` | [checklist](strategy-check-ins.md) | 10 |
| My work | `/[org]/my-work` | [checklist](my-work.md) | 12 |
| Meetings | `/[org]/meetings/rhythm` | [checklist](meetings-rhythm.md) | 8 |
| Strategy tree | `/[org]/strategy/tree` | [checklist](strategy-tree.md) | 5 |
| Plan | `/[org]/strategy/plan` | [checklist](strategy-plan.md) | 13 |
| Health | `/[org]/strategy/health` | [checklist](strategy-health.md) | 6 |
| Plans | `/[org]/map/plans` | [checklist](map-plans.md) | 6 |
| Objectives | `/[org]/map/objectives` | [checklist](map-objectives.md) | 7 |
| Viewer | `/[org]/map/viewer` | [checklist](map-viewer.md) | 2 |
| Contributions | `/[org]/map/contributions` | [checklist](map-contributions.md) | 5 |
| Risks | `/[org]/map/risks` | [checklist](map-risks.md) | 5 |
| Sprints | `/[org]/work/sprints` | [checklist](work-sprints.md) | 9 |
| Workspaces | `/[org]/work/workspaces` | [checklist](work-workspaces.md) | 8 |
| Portfolio | `/[org]/work/portfolio` | [checklist](work-portfolio.md) | 7 |
| Templates | `/[org]/meetings/templates` | [checklist](meetings-templates.md) | 5 |
| Issues | `/[org]/meetings/issues` | [checklist](meetings-issues.md) | 9 |
| Notes | `/[org]/meetings/notes` | [checklist](meetings-notes.md) | 10 |
| Actions & decisions | `/[org]/meetings/actions` | [checklist](meetings-actions.md) | 9 |
| Board packs | `/[org]/meetings/board-packs` | [checklist](meetings-board-packs.md) | 6 |
| Investor updates | `/[org]/meetings/investor-updates` | [checklist](meetings-investor-updates.md) | 5 |
| Risk register | `/[org]/meetings/risks` | [checklist](meetings-risks.md) | 5 |
| Committees | `/[org]/meetings/committees` | [checklist](meetings-committees.md) | 6 |
| Report templates | `/[org]/meetings/report-templates` | [checklist](meetings-report-templates.md) | 4 |
