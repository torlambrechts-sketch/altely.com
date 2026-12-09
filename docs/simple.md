# The new, simpler Betelos (/[org]/s)

A clean new app next to the existing one, built from the design canvas (WS, WT and HP mockups, Betelos theme). Rail: **Home**, **Strategy** and **Teams**.

## Shell
- `app/[org]/s/layout.tsx` with `components/betelos/simple/SimpleShell.tsx`: a navy rail with labelled icons and a top bar (path, search, organisation, person menu). None of the main app's menus, sidebar or tabs.
- Its menu is database driven like the rest: `nav_items` whose keys start with `s.` (`s.home`, `s.strategy`, `s.teams`). A module with more than one page gets a tab row. The rail marks the module whose route is the longest prefix of the path, so a team space under `s/teams/…` stays in Teams. The main app's shell leaves those out, and the simple shell shows only those (`lib/db/views.ts` `simpleShellData`).
- To make this possible the main app's pages moved into the route group `app/[org]/(main)/` with the AppShell in `(main)/layout.tsx`. URLs do not change. `app/[org]/layout.tsx` now only holds the providers and the item drawer, which both apps share.

## Home (`/[org]/s/home`, mockup WS01)
- Navy box with four answers: **Are we on track?** (company key results on track, net confidence and its change since last week), **What needs me?** (decisions, my check-ins, blocks), **What moved?** (key results updated this week, the latest change, how many still miss a check-in; links to the feed), **What needs a look?** (the worst off-track or at-risk company key result; opens in the drawer). Double size adds check-ins by week and key-result health.
- **Teams**: every department and team on one line: lead, members, key results (the unit's own plus company key results its members own), health, confidence, checked in this week.
- **What moved recently**: the change log; items open in the drawer.

## Rules (lib/domain/simple.ts, tested)
- Net confidence = (on track + completed − off track) / key results with a status × 100; not started is left out.
- A unit's key results are those under its objectives; the top unit's are the company objectives.

## Teams (`/[org]/s/teams`, mockups WT01–WT12, HP06, HP07)
**All teams** (`s/teams`): one list of static teams (departments, companies, teams: units that stay) and dynamic teams (one strategic bet with a sponsor, an end date and a lifecycle). Columns: type, lead, members, company key results owned and helped with, team key results, confidence, commitments kept over four weeks, rhythm or lifecycle. **Coverage** (`?view=coverage`) puts the company key results, grouped by company objective, against the teams: Owner or Helps per cell, and per key result Owned, Several owners, Helpers without an owner, or No team.

**Team space** (`s/teams/[id]`, `?tab=`):
- **Overview**: the mission (dynamic teams), **our part of the company strategy** (the team's objectives and the company objective each supports, the pillars, and the company key results the team owns or helps with), the team OKRs and the people (home team, key results, check-in due, standup today). The navy box adds the lifecycle for dynamic teams; double size adds commitments kept by week and the pillars.
- **Standup** (WT10): done, next, blocked, linked to a key result; answers by day; delete with confirm.
- **Check-in** (WT11): every key result of the team with value, status and a note; uses the existing check-in action.
- **Backlog** (WT12): Now, Next, Later, Done on the shared Kanban board; drag to move; items not linked to a key result are flagged; Now has a limit of 3.
- **Rhythm** (HP07): this week's commitments (made Monday, closed Friday: open, kept, renegotiated, missed, blocked), kept by week for eight weeks, and the rituals from the charter.
- **Charter** (HP06): purpose, how we work together, who decides, rituals and signatures. Saving a change asks everyone to sign again. The purpose shows which company objectives the team supports.

Data: `units` got `team_kind`, `sponsor_id`, `starts_on`, `ends_on`, `stage`, `mission`; new tables `team_charters`, `standups`, `commitments`, `backlog_items` (migration 0022). All writes go through writeWithEvents (events + undo) in `lib/db/teamActions.ts`; members, the team lead and admins may write (`canWorkInTeam`). Demo data in `db/seed/teams.ts`: the dynamic team Partner launch (under Sales & Marketing), charters, standups, nine weeks of commitments and two backlogs.

### Rules (lib/domain/teams.ts, tested)
- Coverage: a team **owns** a company key result when its lead owns it; it **helps** when another member owns it, a member owns an initiative or open task that moves it, or a team objective supports its objective. More than one owner team is shown as Several owners.
- Kept share = (kept + renegotiated) / closed commitments; open ones are left out.
- Backlog Now limit: 3.

## Strategy (`/[org]/s/strategy/…`)
Three tabs in the simple shell:
- **Foundation** (`foundation`, mockup WS02): the same foundation page as the main app (journey, pillars, where to play, how we win, horizons, values and guardrails, its own History tab).
- **Company OKRs** (`okrs`, mockups WS03–WS07, WS14, WS15): the plan with its execution views: Outline, List, Kanban, Timeline, Columns, Map and Heat map (`?view=`). Items open in the drawer.
- **History** (`history`): every change in the organisation (foundation, plan and teams) as a timeline with search and filters, and Compare for two foundation versions.

Foundation and Company OKRs share their server code with the main app: `app/[org]/_shared/FoundationPage.tsx` and `PlanPage.tsx` take the route they live at. Links inside shared components go through `inApp()` in `components/betelos/nav.ts`, so a link to the plan stays in the simple app.

Not the same as the mockups yet: the WS "Canvas" (live whiteboard) and "Plan map" (Tability-style cards) views are not built; the plan's Map and Columns views stand in for them.

## Next
My team and Me.
