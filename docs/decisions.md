# Decision log

One line per decision made during the build. Newest first.

| Date | Decision | Why | Decided by |
| --- | --- | --- | --- |
| 2026-12-06 | Plan has 5 views (Outline, List, Kanban, Timeline, Columns), so its view switch is a dropdown; Columns reuses the shared board (one column per pillar); Timeline is one shared component | UI rule 3; reuse | Claude |
| 2026-12-06 | Framework packs are product-level rows (`framework_packs`, from the prototype's FWS: Betelos, OKR, Balanced Scorecard, OGSM). Switching writes org-level `ui_strings` for level names; no data changes | Wave 5: level names change everywhere, nothing is deleted | Claude |
| 2026-12-06 | Dependencies (`dependencies`: blocks / depends on, active / broken) seeded from the prototype's Risks map; an objective is blocked when one of its initiatives is | Prototype has no dependency table; drill-down needs one | Claude |
| 2026-12-06 | Strategy builder = eight checks with suggestions and Fix links (lib/domain/map.ts) | Prototype vBuilder | Claude |
| 2026-12-06 | Email through Brevo's transactional API (BREVO_API_KEY, EMAIL_FROM); sender for now tor.lambrechts@gmail.com | Tor's Brevo account; a Betelos domain sender can replace it later | Tor |
| 2026-12-06 | One-time links (invite 7 days, reset 1 hour, verify 7 days) stored only as hashes in `auth_tokens`; a new link retires older ones | Same pattern as sessions | Claude |
| 2026-12-06 | Email verification is sent at sign-up but does not block use yet | MVP; block unverified accounts later if needed | Claude |
| 2026-12-06 | Rate limits: 10 failed sign-ins per email (50 per IP) per 15 min; 5 reset requests per email per hour. Forgot password always answers the same | Basic brute-force and enumeration protection | Claude |
| 2026-12-06 | The demo organisation never sends emails (its people have example.com-style addresses) | Avoid bounces | Claude |
| 2026-12-06 | Own email + password auth (scrypt, hashed session tokens in the database, httpOnly cookie) instead of an auth library | Small, no extra service, works on Turso; Microsoft SSO can be added later | Claude |
| 2026-12-06 | Sign-up creates the account and a new organisation (admin role, a top unit, an empty company foundation, default roles) | Self-serve launch (handover §2) | Claude |
| 2026-12-06 | The Northwind demo stays open without an account ("Try the demo"); private orgs redirect to sign-in and back | Demo site and real use side by side | Claude |
| 2026-12-06 | The database client connects on first use, not at import | Vercel builds load route modules; an import-time check for the URL failed every build | Claude |
| 2026-12-06 | Microsoft 365 calendar is not connected: Settings › Integrations shows its status, read from AZURE_CLIENT_ID/SECRET. Sign-in and calendar sync need an Azure app registration first | No Azure credentials yet (handover: wave 4, values left empty) | Claude (needs Tor) |
| 2026-12-06 | Inbox is derived, not stored: approvals waiting for me, check-ins due, @mentions and open tasks — for me, or for people in units I lead | Single source of truth; nothing to keep in sync | Claude |
| 2026-12-06 | Five answers are computed in lib/domain/fiveAnswers from the scoped plan, KPIs and initiatives (My = items I own; Team/Department = the department's plan; Organization = whole plan) | Prototype orgOv; open decision on reading the department charter is not decided | Claude |
| 2026-12-06 | "Team" (Team goals, Inbox assignee) = people in units the person leads; admins see everyone | Handover: Team goals by direct report; there is no manager field yet | Claude |
| 2026-12-06 | Comments with @mentions are a new `comments` table; replies point at the thread's first comment. Demo seed adds two mentions of Tor L. so My work has threads | Needed for My work and Inbox | Claude |
| 2026-12-06 | Values and shout-outs live on the company Foundation › Values and guardrails tab (value cards with behaviours, how often each is recognised, shout-outs) | Handover §9 company Foundation | Claude |
| 2026-12-06 | Templates: Betelos library (from the prototype's strategy, initiative, goal and report templates) plus company templates — anyone drafts, admins publish | Handover §9 Templates | Claude |
| 2026-12-06 | "Approved" chip text #12733A instead of #15803D | #15803D on #E6F4EC is 4.42:1, under WCAG AA 4.5:1 | Claude |
| 2026-12-06 | Department strategy: the working rows are the draft; each approval stores a snapshot (foundation, items, the department's objectives) in `foundation_versions`. Any edit to an approved strategy starts v+1 as a draft | Handover §6 versioning | Claude |
| 2026-12-06 | Approver = the foundation's `approver_id` (seed: the CEO) or an org admin; who approves by default is still an open decision | Open decision in handover §12 | Claude (pending Tor) |
| 2026-12-06 | Plan, Check-ins and Health under a unit show the department's own objectives plus the company objectives they support; teams and companies use their department | Handover §4/§6 unit switch | Claude |
| 2026-12-06 | ~~Strategy tree and Health have 4 views, so their view switch is a dropdown (rule: more than 3 options = dropdown)~~ Superseded 6 Dec 2026 by Tor: view switches are segmented buttons as in the prototype | UI rule 3 | Claude |
| 2026-12-06 | Strategy tree Matrix: departments show their part per pillar ("No part yet" in red when missing); teams and companies show "Inherits". Chart is a simple nested org chart | MVP scope | Claude |
| 2026-12-06 | Health has Overview, Initiatives, KPIs and Early warnings (Focus, Key result quality and Decisions come later); Check-ins are on key results | MVP scope | Claude |
| 2026-12-06 | Seed: S&M has an approved v1 (older charter, 28 % margin, no playbook objective) under its draft v2, so Compare has history | Demo data for the acceptance tests | Claude |
| 2026-12-06 | MVP sign-in = pick a demo person (cookie); no auth library yet | Demo site; speed over completeness | Tor (MVP scope) |
| 2026-12-06 | Navigation and all UI text live in the database (`nav_items`, `ui_strings`); org rows override product defaults | Nothing hard-coded on screen; also covers the possible product rename | Tor |
| 2026-12-06 | Server components + server actions; after each write the client refreshes once, and writes run one at a time (`WriteProvider`). React Query not used yet | Simplest reliable data flow for the MVP | Claude |
| 2026-12-06 | No `<Suspense>` around the app shell in the org layout | It held back router refreshes after writes, so pages sometimes showed stale data (all pages are dynamic, so it is not needed) | Claude |
| 2026-12-06 | Plan versions: the working tables are the draft; `plan_versions` keeps one `live` snapshot (older ones `archived`). The badge counts rows changed vs live; Discard restores the live snapshot | Handover: one live + at most one draft, publish | Claude |
| 2026-12-06 | Undo tokens travel to the browser and back (demo MVP); rows are always forced into the caller's org | Speed; harden with server-stored undo before launch | Claude |
| 2026-12-06 | Company Foundation journey shows past, each horizon and summit as cards (no curved path drawing); History tab lists events in a table until wave 3's Timeline/Compare | MVP scope | Claude |
| 2026-12-06 | Tailwind v4: tokens mapped with `@theme` in app/globals.css instead of tailwind.config.ts; Radix primitives used directly inside components/betelos (no shadcn copy) | Tailwind v4 has no JS config by default; fewer files for the MVP | Claude |
| 2026-12-06 | Home: wave 1 dashboards show unit stats, units and people; Five answers come in wave 4. Pages of later waves render an empty box on the shared layout | Waves | Claude |
| 2026-12-06 | Database is Turso (libSQL, EU) instead of Supabase; Drizzle ORM | Tor's choice; database already provisioned | Tor |
| 2026-12-06 | Without RLS, tenant scoping lives in lib/db (every query takes Ctx and filters org_id) and permissions in lib/domain/permissions | SQLite has no row-level security | Claude (follows from Turso) |
| 2026-12-06 | All data database driven; any hard-coded value logged in docs/hardcoded.md | Tor | Tor |
| 2026-12-06 | Every page built from components/betelos on one wireframe (AppShell, PageHeader, OverviewBox, ContentBox, FilterBar, ViewSwitch, DataTable) | Tor | Tor |
| 2026-12-06 | Seed is a demo organisation (Northwind Group); open questions about its membership are not resolved in code | It is demo data | Tor |
| 2026-12-06 | Unit types: prototype Function → `department`, Entity → `company`, Group → `group`, Team → `team`; unit gets a `headcount` column | Handover uses the DB names; prototype stores headcount per unit | Claude |
| 2026-12-06 | Added a `people` table (name, initials, title, colour) linked to auth users | Handover references owner_id/lead_id/person_id but defines no people table; demo people have no logins | Claude |
| 2026-12-06 | Department objectives are ordinary objectives with unit_id and supports_id | Initiatives, goals, check-ins and Health work for departments without new components | Tor |
| 2026-12-06 | The top unit picker switches the whole app (not a filter) | Leaders of a unit work in their own strategy | Tor |
| 2026-12-06 | Department strategy = inherit + extend, draft → approved, guardrails only stricter | Departments own their part without strategy sprawl | Tor |

## Wave 7: governance
- **Where it lives:** Governance pages sit under Meetings as a "Governance" sidebar section (Board packs, Investor updates, Risk register, Board and committees, Report templates), as in the prototype (`renderBoard`). A nav section with its own `route` is its own top-tab group (`tabPages` in components/betelos/nav.ts), so the Meetings tab row doesn't overflow.
- **Board of directors** is a `committees` row with `is_board = true`; its members are the directors (prototype `DIRECTORS`). Meeting series link to a committee via `meeting_templates.committee_id`; board meetings are meetings of a series linked to the board.
- **Report templates** reuse the `templates` table (type `report`, category `board`/`report`, `body.sections`), so they also show in the Templates library. Section labels are ui_strings `bsec.<key>`; section keys are the fixed enum `PACK_SECTIONS`.
- **Read tracking:** a director's read is recorded when they open the Director view of a sent pack (`markPackRead`). The author is not counted (prototype `packReads`).
- **Investor updates:** the handover's acceptance test says "Published", the prototype says "Sent". We use status `published` with the label "Published".
- **Risk bands:** high ≥ 15, medium ≥ 9, low below (prototype `rCol`). Re-scoring stores the old likelihood/impact as "previous" for the trend.
- **Demo data:** added directors Ingrid D. (investor director) and Elin D. (independent director). The prototype calls the independent director "Erik S.", which clashes with Erik S. in SOC engineering, so the demo uses a different name.
- **Permissions:** risks, board packs and investor updates: admins and unit leaders (`canEditGovernance`); committees: admins only.
- Shared components extended rather than duplicated: `CardGrid` (now also used by the Templates library), `TextArea` in Field, `align: "center"` in DataTable, `disabled` on IconButton.

## Wave 8: portfolio and settings
- **Portfolio items are workspaces.** Workspaces gain type (programme/project), stage (proposed, approved, in delivery, closed), priority rank, parent programme and a link to the initiative they deliver. People's time on them is in `allocations` (person or unfilled role, % per month range). Each person has `people.project_capacity` (% of time for projects; prototype `PF_CAP`).
- **Capacity fit** (`lib/domain/portfolio.ts`, prototype `pfFit`): workspaces are filled in priority order; the first workspace that pushes a person over their capacity in a month is flagged "Overbooks <person> <month>". Unfilled roles show "Needs <role>". Closed or completed work uses no capacity; proposed work counts unless left out (filter). The window is 12 months from the current month.
- **Moving** a workspace one month earlier or later moves its dates and allocations (`shiftWorkspace`, with Undo). The prototype's what-if scenario mode is not built (MVP).
- **Planner** is the Plan Columns view built in wave 5 and **Overview** is the Organization dashboard built in wave 4. Neither is duplicated as a new page. **Company templates draft → publish** was built in wave 4 (Templates library).
- **Initiative project view** at `/strategy/initiatives/[id]`: objective, key result, delivering workspaces, tasks, linked risks and dependencies. **Workspace detail** at `/work/workspaces/[id]` with Overview, Tasks, Sprints and People tabs.
- `workspaces.initiative_id` is a plain id, not a foreign key: discarding a plan draft deletes and re-inserts initiatives with the same ids, and the link must survive that.
- **CSV import** (Settings › Users): columns name, email, title, role, unit (role and unit by name). Every row is validated (`lib/domain/csvImport.ts`); good rows are invited (same path as a single invite, so they get the invitation email), bad rows are listed by row number with the reason. Undo removes everyone the import created.
- **Notifications** are per person (`user_prefs` key `notifications`): weekly digest, check-in and action reminders, and channels (email, Slack, Teams). The page shows a preview of this week's digest (`lib/domain/digest.ts`): priorities, check-ins due, scorecard misses. Admins see the whole organisation; others see their own items. Sending on a schedule and the Slack/Teams apps are not connected yet (needs the go-live work in wave 9).
- **KPI data sources** (Settings › Integrations): `data_sources` rows (type, connection details, sync, status, error; never credentials) and `kpis.source.dataSource`. Reconnect clears the error; each KPI can be pointed at a source or back to manual entry. Live syncing is not built.
- Shared component change: Timeline notes on late bars are placed before the bar so they stay inside the box.

## Wave 9: public site and go-live
- **Onboarding** (`/[org]/onboarding`, also under Settings › Get started): sign-up now lands here instead of Home. Steps: organisation name and framework; purpose and up to three ambitions; import the plan from a spreadsheet; invite leaders (role Strategy owner). Finish → Foundation › Pillars, which now also shows the key-result count per pillar.
- **Spreadsheet import:** .xlsx files are read in the browser (`read-excel-file`); CSV files and cells pasted from Excel (tab-separated) are parsed by `lib/domain/csvImport.ts`. Columns by header name: Pillar, Objective, Key result, Baseline, (Current), Target, Unit; one row per key result. Existing pillars and objectives are matched by name; rows without a pillar go under "Imported". Bad rows are listed by row number. Everything goes through `writeWithEvents`, with one Undo.
- **Plans and billing** (Tor: "Plans page only, no provider"): `plans` table (product data, seeded), the org's plan in `orgs.settings.plan`, seats in use = people who are not inactive. Choosing a plan takes effect at once, refused if the plan has fewer seats than people in use. No payments.
- **Microsoft sign-in** skipped for now (Tor).
- **Permissions audit:** `docs/permissions-audit.md`. Added `canEditTask`, and undo tokens are now signed (`UNDO_SECRET`).
- **Monitoring:** `instrumentation.ts` logs server errors as JSON; `/api/health` checks the database. **Backups:** Turso point-in-time restore plus `npm run db:backup`. **Go-live:** `docs/go-live.md`.
- Landing, sign-up, sign-in and password reset were built from the website designs earlier (PR #2) and are unchanged.

## Flaky accessibility scans (fixed)
- The e2e accessibility scans sometimes reported `document-title` (a page with no title). Next.js 15 streams page metadata to browsers, so on pages that wait on the database the `<title>` could arrive after the page was interactive. `next.config.ts` now sets `htmlLimitedBots: /.*/`, which puts metadata in the initial `<head>` for every visitor; screen readers also get the title straight away.

## Plan › Heat map (docs/heatmap.md)
- **TODAY:** date rules read `asOfDate(org.settings)`: the org's `settings.asOf` when set, otherwise today. The demo org pins **2026-12-06**, not the spec's 1 Dec. The seed's task dates match the prototype, and on 1 Dec no task is late, so acceptance tests 2 (Germany's owner cell in Off track colours) and 4 (a late task) could not pass; on 6 Dec, the date of the handoff, three Germany tasks are late and both hold. Unit tests still use 1 Dec.
- **Germany 90-day plan's health is At risk, not Off track:** its latest check-in (27 Nov) says at risk, and the status rule (and prototype `hmIs`) takes that over its Delayed status. Test 2's "Off track" is met by its Sales & Marketing cell, which is Late, in the Off track colours.
- **Blocked tasks:** tasks get a `blocked` status (the heat map's "Task status is Blocked → Off track"). It also shows as a column in Work's Kanban.
- **In review** counts as under way (On track), like In progress.
- **KPI change "since last week":** KPI history in the seed is monthly; the change is latest value minus the previous history point (the scorecard's convention), not invented weekly values like the prototype's `wkSeries`.
- **Open by default:** every initiative except On track and Completed (prototype `hmRows`; the spec names at risk, off track and late; Not started also opens in the prototype).
- **Detail "drawer":** ~~items open in the app's one Modal (no right-hand sidebars).~~ Superseded 6 Dec 2026 by Tor: items open in the prototype's detail drawer from the right; see docs/parity/README.md.
- **Open questions answered with the recommended defaults (Tor: "Ok"):** a person counts in every unit their memberships give them; tasks owned by someone in no department show a striped row; more than five columns scroll sideways with a fixed name column; no export to the board pack yet.
- **KPIs and pillars:** KPIs link to an objective only (no direct pillar link as in the prototype's `kLink`), so a KPI's pillar is its objective's pillar; KPIs with no objective (Customer NPS, eNPS, Managed services uptime) are in "Not linked to a pillar". With the seed's memberships (open question 1), a KPI owner who sits in two departments (e.g. Jonas H. in Finance and Growth DACH) fills both cells.

## 2026-12-06 · Prototype parity (from Tor)

- The prototype is the source of truth for look and behaviour. Pages are brought to parity one by one with docs/parity/.
- Clicking an item highlights it and opens the item detail drawer from the right (prototype S.sel / S.drawer), replacing the Modal.
- View switches are segmented buttons with the navy outline; filters stay dropdowns.
- Overview boxes get the prototype charts, header summary, collapse and double size.
- Maps are drawn on a shared MapCanvas with zoom, fit, 100 %, expand/collapse all and full screen (docs/fidelity-plan-map.md).
- **Heat map details:** the TaskModal and KpiModal from the heat map are superseded by the item detail drawer (rule above).
- **TODAY stays data (Tor, 7 Dec):** dates come from the org's `settings.asOf` (demo: 2026-12-06) or the real date, never from code; tests read expected dates from the data. The fidelity spec's "1 Dec" is read as "the org's as-of date".
- **Features the prototype shows that the product doesn't have yet** (e.g. "Ask Betelos") are shown as visual, inactive placeholders (Tor, 7 Dec).
- **One PR for the parity work** (Tor, 7 Dec): shared pieces and pages are committed one by one on the branch and opened as a single PR at the end.

## Shared piece 1 · Item drawer (docs/parity/README.md rule 2)
- `ItemDrawerHost` is mounted once in the org layout; the open item is in the URL (`?open=type:id`), so reload and links keep it. Any list opens items with `useItem()` / `useItemProps()`; DataTable, OutlineTree, KanbanBoard and Timeline take an `itemKey` and highlight the selected row (light blue, navy left edge).
- Types so far: pillar, objective, key result, initiative, task, KPI (`lib/db/itemDetail.ts`). Others (risks, meetings, people, …) are added with their pages.
- Drawer content follows the prototype (renderDrawer): navy header with type, status, Map, Edit, double size and close; trail to parents; Overview tab plus one tab per child level; Details, first child level, Progress vs pace (`lib/domain/pace.ts`: progress against time used in the current quarter), Activity (events).
- Edit opens the existing item editor (PlanItemModal); tasks change status and Mark done inside the drawer. "Add existing" and "+ New" are visual placeholders for now.
- Pillars have no "We will / We will not" fields in the data model, so the drawer shows owner and description only.
- Client-loaded views listen for a `bt-write` event that every successful write (and Undo) fires, so the drawer reloads after changes.

## Shared piece 2 · Segmented view switches (docs/parity/README.md rule 3)
- Plan (6 views, Map comes with the Plan page), Strategy tree and Health now use the shared segmented `ViewSwitch` instead of a dropdown; `ViewSwitch` wraps if there are many views. Filters stay dropdowns on the search line.

## Shared piece 3 · OverviewBox (docs/parity/README.md rule 4, docs/fidelity-plan-map.md §4)
- `OverviewBox` (navy, chart panels, a second row in double size) and `OverviewControls` (summary, hide/show, double size in the page heading) share one state per box, remembered per person in user_prefs (`box:<key>`, `box2:<key>`). Charts are shared SVG pieces in components/betelos/overview/Charts.tsx.
- **No invented data:** the prototype fills thin weeks with made-up check-in counts and draws the "Plan delivered" line from a formula. The app only plots stored data: check-ins per week from `check_ins`, and the delivered line from a new `plan_snapshots` table (one row per week; every plan change records this week's progress). The demo org's seed adds demo history (check-ins in weeks 1–5 on targets that already have later check-ins, so no "latest check-in" changes; weekly progress), stored as ordinary demo data. Weeks with few real check-ins stay thin.
- Expected pace runs from the first actual value to week-of-quarter / 13 (prototype). Week numbers come from the org's as-of date (demo: week 10 of 13 on 6 Dec).
- Chart colours are the prototype's (`--ov-*` tokens). The palette validator flags two of them for its categorical lightness/chroma checks; they encode status, pass colour-blind separation and contrast on navy, and always come with a legend and hover titles.
- Clicking a pillar bar filters the plan below (`?pillar=`).

## Shared piece 4 · MapCanvas (docs/fidelity-plan-map.md §1)
- `MapCanvas` (components/betelos/map/MapCanvas.tsx): dotted canvas, toolbar (zoom out · % · zoom in | fit · 100 % · expand/collapse all | full screen), drag to pan, Ctrl + wheel / pinch zoom at the pointer, keyboard (+ / − / 0), fit on first open. Zoom and position are remembered per person (`map:<key>:view`); pages keep their expanded levels with `useMapPref`. `MapNode` is the shared card; `MapEdges` draws curves or elbows with label chips.
- Zoom steps are 10 points per click within 30–200 % (the fidelity spec), not the prototype's ×1.2 within 15–250 %.
- First user: Map › Plans (prototype vMPlans) as a tree of unit plans. Score out of 10 from key-result statuses (`lib/domain/mapLayout.ts`). As in the prototype (`mDeepUnit`), a company objective sits in its owner's deepest unit; a department objective in its own unit. Aligned = at the top level, supporting another objective, or supported by one. Clicking a unit card opens that unit's plan (units are not drawer items yet).

## Page 1 · Inbox (docs/parity/inbox.md)
- Built from data like the prototype's `inboxItems`: comments that mention me, replies in threads I started or replied to, comments on items I follow (I commented or was mentioned there), tasks someone else assigned to me (`tasks.created_by`), my open meeting actions, and proposed decisions I have not voted on. Read state is per person (`user_prefs` `inbox:seen`).
- The old Inbox (approvals, check-ins due, tasks; List/Board) is replaced by the prototype's (By day · By item · By type). Check-ins due stay on Check-ins and My dashboard.
- Times: today's entries show the time, older ones "Yesterday" or the date (the prototype shows "12 h ago"); days are relative to the org's as-of date.
- Demo seed: the prototype's conversations (`seedConv`) are added as comments, dated from the as-of date; proposed decisions are dated six days before it; "Approve licence renegotiation mandate" was assigned by Jonas H.
- Nav badges: a nav badge key starting with "!" is an alert (red count on the rail icon and tab, "n new" in the sidebar). Home › Inbox uses `!inbox`: mentions, replies, assignments and votes, as the prototype's badge.
- `FeedList` is the shared grouped feed (groups with counts, rows rendered by the caller).
- **Reduced motion:** with `prefers-reduced-motion: reduce`, transitions and animations are off (app/globals.css). e2e runs with reduced motion, so accessibility scans never read a colour halfway through a transition (an intermittent failure on the board pack page). All accessibility helpers in e2e now name the failing elements.

## Page 2 · Goals (docs/parity/goals.md)
- Goal status now follows the prototype (`gSt`, lib/domain/goals.ts): ≥ 70 %, or ≥ 30 % with over 45 days left → on track; ≥ 40 % or over 45 days left → at risk; otherwise off track. The earlier "progress against time elapsed" rule is replaced everywhere (`goalStatus` delegates).
- SMART checks (prototype `gQual`): Specific, Measurable, Relevant and Time-bound are checked automatically; Achievable is a manual tick, so goals show 4/5 until someone ticks it (the tick UI comes with the goal drawer editing).
- Team goals are the chosen person's direct reports (prototype `pMgr`): a person's manager is the lead of their home unit, or the lead above if they lead it.
- The chosen person is in the URL (`?p=`), so the heading summary is computed for them on the server. Edit and delete stay as row actions (the prototype edits in the drawer).
- `CreateMenu` is the shared "+ X ▾" button. Templates honours `?type=`.
- Accessibility: the Behaviour chip text is darker than the prototype's (#12733a instead of #15803d) to reach 4.5:1.

## Page 3 · Home › My dashboard (docs/parity/home.md)
- Read in the prototype: `homeHead`, `orgOv`, `scopeData`, `dashTabs` / `DTABS`, `vLWeek`, `lpHomeWeek`, `dtKrTable`, `dtIniTable`, `dtTasks`, `dtGov`, `lpNextMeet`, `homeFor`, and the handlers for `decgo`, `meet`, `mrunat`, `hdtab`, `cbx`, `cbx2`.
- Routes follow docs/parity/pages.json: `/home` is My dashboard; `?tab=team|department|organization` picks the other dashboards (was `?view=`). The org landing (`/[org]`) sends leaders to `?tab=organization` and everyone else to `/home` (prototype `homeFor`).
- Top tabs: the module's landing page (same route as the module) leads the tab row, so My dashboard comes first while the sidebar keeps Inbox and My goals on top, as in the prototype. The tab reads "My goals" (the nav row's label; the prototype tab says "Goals").
- Sidebar shortcuts are nav rows of a new kind `link`: shown in the sidebar, never a top tab, and they never win over the real page when the URL is located (Strategy foundation stays in Strategy). Badges: `myGoals`, `checkinsDue|app.dueN` ("19 due"; a `|` names the ui_string that formats the count) and `myWork`. My week stays as the last shortcut so it is still reachable (the prototype has no My week).
- My overview is the prototype's `orgOv` scoped to me (`scopeData`): what I own plus what my tasks, active sprints and workspaces link to; an initiative moves its own key result or else the first key result of its objective (`iniKr`). Pure rules in `lib/domain/homeDash.ts`. Double size adds Pillars progress, KPIs off target, Decisions waiting and Open actions.
- Gross margin is not in my scope in the demo: the prototype puts Tor in workspaces through workspace members, which the seed does not carry. Work items overdue and check-ins due differ from the screenshot because the as-of date is 6 Dec (see Heat map).
- Dashboard tabs live in the URL (`?dtab=week|krs|work|meet|co`). This week is `vLWeek`: Needs you (decisions to vote, my key results without a check-in this week, blocking dependencies), Objectives · progress, What moved recently (the change log, `events`), Next ritual, My tasks this week (tick to complete, with Undo), Written back from meetings. Company shows pillar and objective progress (a condensed `vOverview`).
- Next ritual is the next planned meeting with a fixed time; 1-1s have no time and are skipped (prototype skips the 1-1 check-in template). Prepare opens the meeting; Start live opens it with `?live=1` (the live mode itself comes with the meetings pages). Decide goes to Meetings › Actions and decisions.
- Written back from meetings is empty until actions are linked to the tasks they create (no such link in the data yet).
- Demo seed: the prototype's change log (`D().log`) is seeded as four `events` rows. Values in change lines use the app's unit format ("4.5 €m"), not the prototype's "€4.5m".
- The greeting is worked out in the browser from the local hour (the server does not know the person's time zone).

## Pages 4–6 · Home › Team, Department, Organization (docs/parity/home-tab-*.md)
- Read in the prototype: `vDash`, `dashBody`, `dashTiles`, `krList`, `iniStack`, `peopleTable`, `unitTable`, `dtKrTable`, `dtTasks`, `dtGov`, `DTABS`, `dtScope`, `orgOv`, and the handlers for `dteamset`, `ddeptset`, `dunit`, `osel`, `spgo`, `wsgo`.
- One component for all three (`components/betelos/home/UnitDashboard.tsx`) and one loader (`unitDashboardVM`); the navy overview is shared with My dashboard (`HomeOverview`). The old Five answers box, dashboard tabs, units list and stat tiles on Home are gone.
- Scope: the people of the unit and its sub-units; the organization sees the whole plan (prototype `orgOv()` without a scope) and its first number is Ambition {year}: the average way from base to target of the foundation's ambitions, year from the org's period.
- Tabs follow `DTABS`: Team (Overview, Key results, Work, Check-ins, People), Department (Overview, Key results, KPIs, Teams, Initiatives and work), Organization (Overview, Key results, KPIs, Departments, Delivery, Governance), in the URL as `?dtab=`.
- Default team: the first unit of type team (before companies), as the prototype opens on Partner channel. The unit dropdown is the shared `UnitPicker`.
- `osel` (a person) opens that person's goals (`/goals?p=`); the prototype opens a person card. A row in the Teams/Departments table opens that unit's dashboard (`dunit`). `DataTable` gained `onRowClick` for rows that go somewhere instead of opening an item.
- Sprint cards go to Work › Sprints (`?sprint=`), workspace cards to the workspace. "Stand-up today" is left out of the people table: stand-ups are not in the data yet.
- Meetings in the next 14 days count planned meetings with a fixed time, of monthly or rarer cadence, chaired by someone in the unit (all for the organization). The prototype also counts meetings people attend; attendees are not in the data, so Sales & Marketing shows 0 instead of 1.
- Work done this week counts done tasks due in the last seven days (the data has no completion date).
- Two key results share the name "Partner-sourced pipeline" (company and department), so it can show twice in a column, as the prototype shows "MDR attach on new deals" twice.

## Overview boxes: one box, controls in the page header (feedback on the Organization dashboard)
- Every navy overview is one box with no title bar; hide/show (chevron) and double size (corner icon) sit in the page header next to the summary, as in the prototype (`ovCtl`). The box disappears when hidden and the chevron turns down. Strategy tree, Check-ins, Health and Builder moved from a titled navy `ContentBox` to `OverviewBox` + `OverviewControls` (no double size there yet). The old second navy box on Home (unit stats) is gone.
- Every line in a Home overview is a button: items open in the drawer (key result, initiative, KPI, objective, pillar); decisions and actions go to their page.
- Preference saves for hide/double run one after another and write only the changed key, so quick clicks cannot land out of order.
- "Ask Betelos" is shown as an inactive placeholder button, bottom right (docs/hardcoded.md).
- **Drawer:** a click outside the item drawer closes it (as Esc does), unless that click opened another item or landed in a dialog, menu, dropdown or toast.

## One overview component on every page
- The navy overview is part of the page heading: `PageHeader overview={{ boxKey, label, summary, double, children }}`. PageHeader puts the summary, hide/show and (with `double`) double size in the heading and renders `OverviewBox` right under it. No page builds its own blue box or its own controls.
- Box content is built from shared parts: `OverviewStats` (numbers row), `OverviewRow` (panels), `OverviewPanel`, `OverviewMore` (second row, only at double size). `StatTiles` and the navy variant of `ContentBox` are removed; `ContentBox` is always white.
- Pages moved: Home (all four dashboards), Inbox, Plan, Foundation (`FoundationJourney`), department foundation (`DeptCharter`), Strategy tree, Check-ins, Health, Builder. Each has a summary line next to the controls.
- Pages keep no hand-written markup: the Microsoft 365 card is `IntegrationCard`; a heading summary without an overview is `PageHeader summary`.
- e2e/overview-consistency.spec.ts checks every overview page the same way.

## Maps and the strategy tree open units in the drawer
- A unit is a drawer item (`unit:<id>`, label "Plan"): lead, people, objectives, % aligned (departments), and its objectives, key results and initiatives; links "Open the plan →" and "Open the foundation →" go to the full pages. The company plan for the top unit.
- Map › Plans cards and Strategy tree units (tree rows, chart cards, matrix names) open that drawer and stay highlighted, instead of leaving the page. `DrawerDetail` gained `href` for links to pages.
- Map › Risks keeps its blocker drill-down dialog until its own parity page.

## Page 7 · Strategy › Foundation (docs/parity/strategy-foundation.md)
- Read in the prototype: `vFoundation`, `fndJourney`, `fndOv`, `ftOverview`, `ftWtpRows`, `ftHtw`, `ftGr`, `ftMon`, `planPanel` (sidebar), and the handlers for `fndtab`, `fedit`, `fte`, `pfgo`, `shout`, `wkv`.
- Overview: the journey road (`JourneyRoad` chart in overview/Charts) with "You are here", the Now card's way to the ambition, a gold summit card, how we travel and "n initiatives moving us"; double size adds key numbers, horizons, guardrails and values. Summary: "Ambition {year} · n % of the way from baseline". The pencil in the heading opens the foundation editor (`?edit=1`).
- Statuses come from data, not code: foundation items can link to key results (`extra.krIds`), an ambition (`extra.ambition`), be an exclusion (`extra.exclude`), and guardrails carry a limit (`extra.limit`, `limitDir` min/max). Rules in `lib/domain/foundationStatus.ts`; the demo seed carries the prototype's links (FT_WTP, FT_HTW, FT_GR). Where to play, How we win and guardrails show Evidence and Status columns; tabs show "Pillars · n off" and "Values and guardrails · n breached".
- Overview tab: the strategy in one paragraph (a ui_string with bold values), what changed recently (key-result check-ins with values, newest first), a tile per tab, and Needs attention with Add to next review. The seed adds the prototype's check-in feed as key-result check-ins (earlier value a week before), so check-ins due drop to 16.
- Strategy sidebar follows the prototype (PLAN section, PILLARS list with progress and +, Next ritual card), and keeps Builder at the end of PLAN (Tor's choice). The pillars list and ritual card are nav rows of new kinds `list` and `card` whose `badge` names the data (`pillars`, `nextRitual`); they never count as pages. Check-ins shows "n due" in the Strategy sidebar too.
- Breadcrumb stays "Strategy / Foundation" (the prototype shows "Strategy / Plan / Strategy foundation").

## Page 8 · Strategy › Strategy tree (removed; see "Organization and My strategy replace Strategy tree")
- Read in the prototype: `stUnits`, `stM`, `stTree`, `stDots`, `stBar`, `stStg`, and the handlers for `stgo`, `stx`, `wkv`.
- Per unit (prototype `stM`): People = people in Betelos in the unit and its sub-units; key results = the ones those people own (all for the top unit); progress and status from them ("No key results" when none); pillar dots = the department's written parts, or for teams and companies the pillars their key results sit under; objectives = company objectives (top), department objectives (departments) or the objectives their key results belong to.
- Units with sub-units have a collapse/expand chevron (`stx`); while searching or filtering every match shows.
- The four numbers stay in the navy overview (one overview component everywhere, Tor's rule) instead of the prototype's white tiles, with the prototype's detail lines under each number (`OverviewStats` gained `sub`).
- `stgo` opens the unit in the drawer (plan, foundation links) instead of switching the unit at the top, as agreed for maps and the tree.

## Page 9 · Strategy › Check-ins (docs/parity/strategy-check-ins.md)
- Read in the prototype: `ckLog`, `ckItems`, `ckInfo`, `ckPass`, `ckForm`, `ckRow`, `vCheckins`, `ckSave`, `ckOverview`, `ovMoreCk`, `ckMoveKeys`, `ckDiagram`, `ckKanban`, and the handlers for `ckOpen`, `ckR`, `ckOwner`, `ovf`, `vseg`.
- People check in on objectives and initiatives, grouped by pillar (Tor's choice), as in the prototype. An objective's check-in can update its key results' values in the same form (each logged as a key-result check-in, so the feeds on Home and Foundation keep working); a new objective status is set on its weakest key result (prototype ckSave). An initiative's check-in sets its status and progress. Server action `checkInItem`, all through writeWithEvents, with Undo.
- Flags (lib/domain/checkins.ts): off track, at risk, behind pace (15+ points; initiatives against their start–due, objectives against the quarter), overdue, no check-in 14+ days. "Checked in this week" = since Monday of the as-of week; due Friday.
- Check-ins store the status before (`check_ins.prev_status`, migration 0013) for "what changed since last week". Slipped due dates are `events` rows (field due, before → after); the change log on Home now reads "Moved the due date of … from … to …".
- New shared charts in components/betelos/charts/FlowCharts.tsx: `StatusFlow` (last week → this week strands) and `SlipTimeline` (was due → now due, today marked); the Board view is the shared `KanbanBoard` (Got worse, Improved, Slipped, No change).
- Filters live in the URL (`ck`, `owner`, `mv`, `cf`, `form`) so the overview panels and the list share them. `FilterBar` gained on/off `toggles` (All items, Only mine); `BarList` rows can show their own text (e.g. "0/6").
- Demo seed: the prototype's check-ins on objectives and initiatives are kept the same number of days before our as-of date (prototype today 1 Dec, ours 6 Dec), with their previous statuses and two slipped dates (Shared service desk rollout, Analyst hiring plan, using our due dates). Some of them now fall in the current week, so "checked in this week" shows 7 of 24 instead of 0.
- Not built: the workspace line under initiatives (`wsgo`, latest workspace update suggesting a status); workspace updates are not in the data yet.

## Page 13 · Strategy › Plan (docs/parity/strategy-plan.md, docs/fidelity-plan-map.md §3)
- Read in the prototype: `vPlanner`, `plNodes`, `plMap`, `plMount`, `plF`, `plDim`, `plAdd`, and the handlers for `ost`, `fold`, `expand`, `collapse`, `orAdd`, `orMenu`, `ovf`, `pvSide`, `new`.
- Map view (fidelity test 9): `PlanMap` on the shared MapCanvas, pillar → company objective → initiative (→ tasks with the Tasks switch), key results with mini bars inside the objective card. Pillars after the second start folded. Selecting a card opens it in the drawer and dims the cards outside its line (the prototype's permanent Details panel is the drawer here). "Drag to add" chips: drop + Objective on a pillar, + Initiative on an objective, + Task on an initiative; + Pillar is a click; "+ Initiative" under the selected objective. Department objectives stay on Map › Plans and the Strategy tree, as in the prototype.
- `layoutTree` lays out several roots one under the other; `MapNode` gained a `body` slot and a drop target.
- Filter line as the prototype: Owner (Everyone), Filter, Key results and Tasks switches; `OutlineTree` gained a Branches menu (Expand all, Collapse to pillars). The outline starts with the Ambition row (foundation ambition, owned by the top unit's lead, way to the ambition as progress). Tasks come with the plan data.
- Row actions stay the existing hover icons (+ key result, + initiative, edit, delete) instead of the prototype's "Insert below" and ⋯ menu.
- "Run the business" objectives keep their own group at the end of the outline (the prototype does not show them).

## Page 14 · Strategy › Health (docs/parity/strategy-health.md)
- Read in the prototype: `vHealth`, `hOverview`, `hMore`, `hOver`, `hFocus`, `hCheck`, `krQ`/`hKr`, `hDec`, `hWarn`, `seedPulse`, `pulseRes`, `recallMatch`, `hRetro`, `hScores`, `hWarnList`, the section views, and the handlers for `hv` and `hraise`.
- Seven scores as in the prototype (Tor's choice: add the missing data). Rules in `lib/domain/health.ts`. New data (migration 0014): decisions `due` (decide-by date); key results `kind` (lead/lag) and `lead_id` (the lead measure a lag result is paired with); `pulse_runs` and `pulse_responses` (Strategy pulse: recalled priorities, 1–5 ratings, leaders' ranking); `retrospectives` (planned, happened, why, change); issues `source_key` (a raised warning shows "On the issues list").
- Demo seed: lead/lag on the first four key results (prototype seedHealth), the Q4 2026 pulse generated as in seedPulse (everyone but the board), no retrospectives yet (Learning loop 0, the weakest score, as in the prototype).
- One content box with a Section dropdown (Overview, KPIs, Early warnings, Focus, Check-ins, Key result quality, Decisions, Strategy pulse, Retrospectives), in the URL as `?s=`; the overview's score rows open their section. Add to issues, lead/lag, pulse answers and retrospectives are server actions with Undo.
- Limits: company 5 pillars, 3 objectives per team; read from `orgs.settings.limits` when set, else these product defaults (docs/hardcoded.md). Objectives count for the team of the objective's unit; key results for their owner's primary unit.
- Numbers differ from the screenshot where the data or date differs (as-of 6 Dec): more overdue tasks and silent key results give 19 warnings (prototype 10) and lower check-in discipline.
- The old Health views (objectives table, initiatives) are replaced; the plan's objectives are on Plan.

## Map module · Plans, Objectives, Viewer, Cascade, Contributions, Risks (docs/parity/map-*.md, docs/fidelity-plan-map.md §2)
- Read in the prototype: `mapPanel`, `mFbar`, `mStF`, `mShell`, `vMPlans`, `vMDrill` (Map v2, with `mCard2`, `mPill`, `mDeepUnit`), `vMView` (`svRel`, `svTasks`), `vMap` / `vMapCascade` / `mapDD`, `vMContrib` (`mUnitOf`), `vMRisk` (`pWin`, `pMonths`), `iniKr`, and the click handlers for `data-mk`, `data-mx`, `data-mpx`, `data-mpu`.
- Sidebar: a Views section with a line under each page (`ui_strings` `nav.sub.<nav key>`, shown by AppShell for any nav item that has one) and a Links widget (nav kind `list`, badge `links`: "{n} links · {b} blockers" from the dependencies table).
- One shared filter line for every Map page (`MapBar`): Search the map, page pickers (objective; levels and layout on Cascade), Filter › Status (Needs attention, Off track, At risk, On track), count and "+ New objective" (opens the Plan's new-objective form, `strategy/plan?new=objective`). It sits in its own white box above the canvas (`MapCanvas bar`, `MapBarBox`). The prototype's Card details menu, eye toggle and info side panel are not built (the item drawer gives the details).
- Objectives: the objective web on MapCanvas, opening on the first off-track objective; the objective is in the URL (`?obj=`) so the page title follows it. Plan above, "contributes to" left, relationships (linked KPIs and lead measures: "Leading indicator for this"; blockers: "Blocks this"; dependencies: "Depends on this") and contributors right, measures (key results) and actions (initiatives) below. Count pills (`MapPill`) fold a branch, remembered per person. Clicking another objective re-centres; other cards open the drawer. Rules in `lib/domain/mapViews.ts` (`objectiveWeb`). A dependency between two items of the same objective is not a relationship of the objective (prototype shows Partner program DACH as "Depends on this"; here it is already an action).
- Viewer: lanes Objectives (Key results below) · Initiatives · Tasks · Detail, as in the prototype (not a canvas). Selecting lights the chain (`viewerChain`) and dims the rest; Detail shows the item and its alignment, with "Open full details" to the drawer. The dashed connectors between lanes are not drawn.
- An initiative moves its own key result when it names one of its objective's, else its objective's first key result (prototype `iniKr`; `initiativeKrs`).
- Cascade: the tree on MapCanvas (ambition → pillars → company objectives → key results → initiatives → tasks), objectives start folded, the toggle shows the number of items below, Levels (ambition to tasks … pillars) and Layout (left to right, top down) pickers. Initiatives hang under the key result they move. The ambition card is the foundation's ambition line (shared with the Plan outline: `ambitionLine`). The old Columns / Cascade lists are gone.
- Contributions: one lane per department; an objective's lane is its owner's department (member first, then lead), else the root (prototype `mUnitOf`); arrows from an objective to the one it supports. Selecting opens the drawer and dims what is off its path (prototype: click highlights, double-click opens). Opens at 70 % from the top left (`MapCanvas initialZoom`) instead of fitting, as in the prototype. The side panel (alignment score, unaligned, duplicates, add link) is not built.
- Risks: six months from two months before today, the Today line, initiatives and tasks with links plus up to three overdue tasks, placed by start date in rows (`riskLayout`); connectors labelled "broken · depends on" / "active · blocks", red dashed unless resolved. The state comes from the dependency's stored status, not from dates. The old blocked-objectives table and drill-down modal are replaced (the blocker and its owner now show in the Objective map). With our as-of date (6 Dec) more tasks are overdue than in the screenshot (1 Dec). The side list of issues and the add-link form are not built.
- Dimmed cards are faint on purpose (as in the prototype), so the a11y checks run with nothing dimmed.

## Work › My work (docs/parity/my-work.md)
- Read in the prototype: `renderWork`, `vMyWork`, `myRow`, `vMyWeek`, `spDay`, `spStats`, the My work overview (`ov mywork`) and the handlers for `tdone`, `focus`, `wkv`, `tnew`, `sunew`, `mwmen`, `spgo`, `wsgo`, `ibopen`.
- My work moved into the Work module as its first tab (Tor's choice): My work · Sprints · Workspaces · Portfolio, with our extra Tasks tab last. The Work sidebar shows counts, Active sprints (day and % done), Workspaces (code badge and status dot) and a Stand-up due card. Home's "My work" shortcut stays and links to the same page.
- New data (migration 0015): `tasks.focus_on`, the day a task was starred as today's focus. Points are the existing task estimates. Demo seed stars Board pack and 2027 budget frame.
- Stand-ups are not built yet: "Post stand-up · due today" and the sidebar card are inactive placeholders (docs/hardcoded.md).
- Groups: Today's focus, Overdue, Due this week (7 days), Later, No due date, Done in the last 7 days (done date = the task's last update). Rules in `lib/domain/myWork.ts`. "Viewing as" is in the URL (`?as=`); the view too (`?view=kanban|week`). The Week planner is the existing My week component.
- The new-task form is one shared component (`NewTaskModal`) for Work › Tasks and My work.

## Meetings: All meetings, Templates, Issues, Notes, Actions & decisions (docs/parity/meetings-*.md)
- Read in the prototype: `renderMeet`, `meetPanel`, `vMeetings`, `vLRhythm`, `lpMeetSeg`, `ov meetings`, `vTemplates`, `tplStats`, `vIssues`, `issRow`, `issRank`, `mIssSolve`, `mIssNew`, `xIss`, `vMActions`, `actRow`, `decCard`, `vtally`, `vMNotes`, `nReader`, `nRead`, `nList`, `nBar`, `mkSeed`, `mkAct`, `seedNotes`, `NTD`.
- Navigation (Tor's choice): one All meetings page with Rhythm, List, Calendar and Board views; then Templates, Issues, Notes, Actions & decisions; This week and Scorecard stay as extra pages; Governance as before; a Coming up list in the sidebar (routine weekly and bi-weekly rituals left out). `meetings/rhythm` redirects to All meetings. The tab row follows the sidebar order (the prototype's tab row orders Issues and Notes before Templates).
- Sidebar counts: upcoming meetings, templates, open issues, notes missing, "open actions · decisions to vote" (a badge can now show two counts: `a,b|ui.string`).
- Meeting types get colours from a validated categorical palette (`--cat-0…7`, in template order) instead of the prototype's per-type colours.
- Rhythm: the as-of date decides the quarter and current week; "Written back" counts actions turned into tasks. Prepare and Start live meeting both open the meeting page (the run view).
- Issues: priority 1–3 replaces the old up/down rank (`issues.rank` holds it, 0 = not set); order = priority, then votes, then oldest. Solve can create a to-do (a task) and record a decision. Issues open in the item drawer (new drawer type `issue`). Demo issues belong to the Management review.
- Actions & decisions (Tor's choice): "→ Work item" creates a task for the action's owner and links it (migration 0016: `actions.task_id`). Decisions can be deferred; the decider or an admin approves, rejects, defers or reopens. "Not voted" counts the people who rated the meeting.
- Notes (Tor's choice): notes are sections with marks (migration 0017: `meeting_templates.note_headings`, `meetings.note_sections`, `note_status`, `note_by`, `marks`). Demo seed: the prototype's notes on the six latest past meetings, marks read from the section headings, plus the Management review's info update and roll over. Reader, List and Timeline are built; Cards and Classified are not yet. A task mark creates a task (owner: the note-taker), a decision mark is logged as a decision of the meeting, a risk mark goes into the risk register; the mark remembers what it became. Writing and marking notes still happens on the meeting page's free-text notes; the section editor and "Roll over" picker are not built.
- Templates: Cards, List and By cadence; "Create meeting" from a template (name, date, time, length, chair). "Brings in" and note-section counts on the cards are left out.

## Work › Sprints, Workspaces, Portfolio (docs/parity/work-*.md)
- Read in the prototype: `vSprints`, `spCard`, `spListAll`, `spTimeline`, `spHealth`, `spDay`, `spStats`, `linkObj`, `linkChips`, `vWorkspaces`, `vPortfolio`, `pfApprovals`, `pfRoad`, `pfCapView`, `pfInit`, `wsQuad`, `pfDots`, the Work overviews (`ov sprints`, `ov workspaces`, `ov portfolio`) and the seed data for sprints, workspaces, milestones, updates and gates.
- New data (migration 0018, Tor's choices): sprints and workspaces store the strategy they move (`links`: initiative, key result and KPI keys, shown as chips with a status dot); workspaces get a code, milestones, budget (approved, actual, forecast in k€), baseline end and a pending stage gate; `workspace_updates` holds short status updates ("Last update 27 Nov by Paul W."). Demo seed follows the prototype.
- Sprints: Cards (Active, Planned, Completed as a list), List, Kanban and Timeline; health of an active sprint = points done against a straight line (`sprintHealth`); team = the sprint's unit, else the person (personal sprint). "+ New sprint" creates a planned sprint (Undo). With our as-of date (6 Dec) the active sprints are at their last day, so their health reads worse than in the screenshot. Not built: the sprint detail page, burndown sparkline, stand-up counts, "+5 pts added" (task add dates are not stored), Cadence.
- Workspaces: Cards, List and Kanban by status; members = owner, task owners and allocated people. "+ New workspace" opens the Portfolio (where new work is ranked).
- Portfolio: gates waiting for approval with Approve / Send back (approver or admin; approving "Approve to start" moves a proposed workspace to approved, "Approve the plan" to in delivery; Undo). Scope · time · € · people dots (`healthQuad`): scope is always on track because scope changes are not tracked yet. Roadmap rows show milestones as diamonds, the baseline as a dashed outline and proposed work striped (the shared `Timeline` gained `marks`, `baseline`, `striped`, `today`, `labelWidth`, `head`). Months start at the as-of month. The Proposed switch leaves proposed work out of capacity. What-if and the Dependencies view are not built.

## Meetings › Governance: Board packs, Investor updates, Risk register, Board and committees, Report templates (docs/parity/meetings-*.md)
- Read in the prototype: `renderMeet` (Governance tab), the governance sub-tab row, `vBoard`, `vInvUpd`, `vRisks`, `vCommittees`, `vRtpl`, and the overviews `ov board` and `ov risks`.
- Tabs: the Meetings tab row now shows Governance as one tab (any section with its own route becomes one tab), and the governance pages sit in a second, segmented row (`subTabs` in components/betelos/nav.ts, rendered by AppShell). Page names stay as in the sidebar (Risk register, Board and committees, Report templates) instead of the prototype's shorter sub-tab labels.
- Board packs: overview (packs by status, decisions to vote, next board meetings); the next board meeting and its checklist sit at the top of the Board packs box with Open board pack and Meeting; cards carry a status colour strip (`CardGrid accent`). The "Risk register reviewed this month" check is not built.
- Investor updates: months list, Write the update and Preview side by side (the table is gone); Status is an inline filter.
- Risk register: overview (open risks by score band, by category, highest risks); Status is an inline filter (Open by default). The prototype's R-numbers and its initiative-level risk are not in our data.
- Board and committees, Report templates: colour strips on cards; Kind is an inline filter on Report templates. Committees keep Edit / Delete (for admins) instead of "Schedule meeting".

## Strategy › Organization and My strategy replace Strategy tree
- Tor asked to drop the strategy tree and build the artifact "Organization & My strategy" (OS1–OS3, MS1–MS3). All six artboards are view switches: three on Organization, three on My strategy. `/strategy/tree` redirects to Organization.
- A unit strategy reuses the unit foundation (`foundations` with a `unit_id`): no row = Not started, draft = Draft, sent = In review, approved = Published. Purpose = the foundation charter; "We will not" = its Where-we-play item "Not for us".
- Unit objectives support a company objective, an objective of their parent unit, or are marked Run the business (`linkObjective`).
- The demo seed adds the mockup's unit objectives (uo1–uo15) and unit foundations in each state. Demo data only.
- Leads edit their own unit; admins edit every unit; the foundation's approver approves or returns.

## Strategy › Builder: eleven builder views (SB01–SB11)
- Tor asked for all eleven builder artboards of the artifact "Strategy plan" as cards on Strategy › Builder; picking a card opens the view (`?view=`). Tor will review and remove views later. The strategy checks stay below the cards and in the Guided builder's review step.
- Every view edits the company plan in place through the existing plan actions (updatePlanItem / addPlanItem / deletePlanItem, saveTask, saveFoundation for the ambition) and the new saveKpi; every write shows a toast with Undo, deletes ask to confirm.
- The Planning board needs a stage: migration 0019 adds `stage` (idea · draft · review · approved; empty = live) to objectives, key results and initiatives. The demo seed puts a few items in earlier stages.
- The shared Timeline gained `onMove` (drag a bar, drag its end) instead of a second timeline.
- X-matrix is four link grids side by side rather than a rotated X. Canvas shows the pillar description as its focus (there is no "Not doing" field per pillar).
- Follow-up (Tor): the Cascading sheet is the Builder's default view; the cards moved to `?view=all` ("All builder views"). The cards and every builder view use the Plan page's filter bar (search, Owner, Pillar / Status filter, Key results and Tasks switches, count, New objective). The sheet fits inside its box at 1280–1440 px: compact number, date and status cells, one Due column (start dates are edited in Timeline and the Sheet's initiatives tab), horizontal scroll inside the box only as a fallback.

## Strategy › Planner (PV1–PV5)
- Tor asked for the artifact page "Strategy planner · purpose views" as a new Strategy tab, Planner (`/strategy/planner`). The purpose (Plan · Align · Execute · Review) is a segmented view switch; "Start with" and the unit pickers sit on the search line.
- Links between strategies reuse the dependencies table (objective → objective) with the kinds depends on, delivered with, shares a KPI, needs input from and conflicts with, and a review date (migration 0020). Map, Home and Portfolio ignore objective links so their counts are unchanged. An agreement's status is the linked objective's status.
- Review edits are check-ins: changing a status or a decision writes a check-in (the decision is the check-in's "next" text). Key results check in through the drawer.
- "Save as my view" is not built; the purpose, start and units live in the URL so a view can be bookmarked.
- Demo seed: five links for Sales & Marketing (to Security Operations, Growth DACH and Operations & Delivery).

## Lab › Planner (docs/lab.md, 2026-12-08)
- Tor asked for one standard view for as much as possible, in a new experimental main menu. "Lab" is that menu; Planner is its first page.
- Comparing two units is in the Filter menu on the search line ("Compare with"), so the line stays one row; the comparison shows above the chosen view.
- Starting the columns with an initiative turns them into horizons (next week, 90 days, 180 days, not scheduled), as in the planner mockup PV2.

## Lab › Planner: PV1 look and Edit switch
- Tor asked for the PV1 look (purpose tiles, Start-with menu in the first column, navy selected card, composer, links strip) on Lab › Planner, plus an Edit switch. Edit is off by default and kept in the URL (`?edit=1`); it is only shown to people who may edit.
- In Edit mode a click still drills in (as in PV1); renaming is a double-click. + opens a composer instead of creating "New …" straight away.
- `PurposeTiles` is a new shared component; icons layers, target, chart-line, play, link, align-left and enter were added to Icon.

## Lab › Planner: All units
- Tor asked for a switch to see and edit every unit's elements together, marked by colour or boxed by unit. Both: cards are boxed per unit, and the box is coloured by department (8 categorical tokens cannot give 13 units their own colour; teams inherit their department's). Units are ordered as in the org chart.

## Lab › Planner: heat map
- Tor asked for the heat map from the "Strategy planner" artifact (just the heat map for now): selectable rows and columns, cells showing the next level down (pillar → objectives, objective → initiatives, initiative → tasks), and a department filter. The cascade of columns under the heat map in the mockup is not built.
- Objective rows are the company objectives; a unit's initiatives appear under the company objective their objective supports, in that unit's column. Task columns use the owner's primary membership.

## Lab › Planner: task planner columns
- Tor found tasks missing in the week / 90 / 180 day columns (done tasks were hidden) and asked for other scales with a dropdown. The Columns menu offers week · 90 · 180 days, weeks, 30 days, quarters and status; every scale shows every task (Overdue, Later, Not scheduled and Done columns).

## Lab › Planner: simplified
- Tor: "outline and list must be combined"; drop the top navy bar and the purpose boxes for now. List is folded into Outline (Unit column, Start with includes tasks); the overview and PurposeTiles are no longer used on the page (the PurposeTiles component stays in components/betelos).
- All Lab filters are dropdown menus (FilterBar `menu`), and the task planner's Columns menu sits on the filter line before Unit instead of its own row.

## Lab › Planner: Needs you now
- Tor asked for the navy box layout from Strategy › Plan on Lab, with the "Needs you now" mockup. It is the PageHeader overview (double size allowed). Check-ins only list key results at risk or off track (the demo has few key-result check-ins, so every key result would otherwise show as "never"). A decision's date is set to a week out by "Agree a date" (the link's review date).
- Follow-up (Tor, "Plan at a glance" mockup): six level tiles with a + create form replace the six numbers. Overdue, check-in and decision counts now show in the tiles' attention lines and in Needs you now. Milestones are key-result targets at their objective's due date, and + on Milestones creates a key result. There is no milestones table (no migration).
- Lab › Executive brief (Tor's mockup). Agreed choices:
  - Money comes from a new `initiative_spend` table, seeded with Northwind figures for 2026 with actuals through November.
  - The portfolio agent is rule-based. Its questions open a modal with an answer worked out from the data.
  - The right-hand panel is the shared item drawer, with new Outcomes and Money tabs. They open first from the brief.
  - The four answers are the navy overview box.
  - The mockup's Brief / Portfolios / Decisions switch is the board's view switch.
  - The help icon replaces the description under the title.
  - "Portfolios" are the pillars.
- Follow-up (Tor): "Ask the portfolio agent" is gone from the Executive brief: no header button, no ready-made questions or answer window. The morning read with its links stays.
- Follow-up (Tor): the Executive brief uses the mockup's side window beside the Portfolios list, not the item drawer. This departs from "no right-hand sidebar" because the mockup wins. It shows only while an initiative is picked, and "Open initiative" opens the shared drawer. OutlineTree gained a `select` mode (rows pick into a panel on the page).
- Follow-up (Tor): in the Executive brief a whole portfolio can be selected (its row selects the group), and the list shows one card per portfolio as in the mockup (OutlineTree `grouped`). The item drawer's Outcomes and Money tabs now also show for pillars. Key results there carry no share line, because the portfolio carries all of its own movement.

## The simple app has its own shell (Dec 2026)
Tor asked for a clean new application, Home only for now. It lives at `/[org]/s` with its own shell (SimpleShell: labelled navy rail and top bar) instead of the main AppShell, so the "one wireframe" rule holds inside each app, not across both. Main app pages moved into the route group `app/[org]/(main)` (URLs unchanged). Its navigation is still `nav_items` (keys `s.*`), hidden from the main app. See docs/simple.md.

## Simple app › Teams data (Dec 2026)
Teams are units: no separate team table. A unit gets a kind (static or dynamic) and, for dynamic teams, a sponsor, dates, a lifecycle stage and a mission. Charter, standups, commitments and backlog are new tables keyed by unit. The backlog is its own table, not tasks, so team backlog items do not appear in My work or sprints. The demo's dynamic team Partner launch changed counts in three older e2e checks (Lab heat map units, Home department teams, Settings units); those expectations were updated.
