# Betelos — Claude Code handover

Dec 6, 2026 · @Tor

## How to use this handover

This doc tells Claude Code how to turn the Betelos HTML prototype into a production app. The prototype is the source of truth for behaviour and look; this doc is the source of truth for structure, data and rules.

- **Prototype:** [Betelos · Plan › Strategy](https://claude.ai/artifact/Kr11voFJd1cZoL4xBNyVRR), one self-contained HTML file (`index.html`, about 7,000 lines, vanilla JS, state in `localStorage` key `betelos-plan-strategy-v1`). Save it in the repo as `reference/prototype.html`. Read it; never ship it.
- **Design canvas:** [Betelos – Strategy top bar: 10 journey concepts](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u) holds the chosen mockups per feature (pages: top, home, ftabs, htabs, values, mywork, Department strategy, Strategy tree & history).
- **Sample data:** the Northwind Group org in the prototype (1,240 people, 5 departments, 6 teams, 1 subsidiary) becomes the seed script.

Read order for Claude Code: section 10 (instructions), then 5 (data model), 6 (rules), 7–8 (design and components), 9 (pages). Build in the waves in section 10; each wave ends with its acceptance tests in section 11 passing.

## Product summary and launch scope

Betelos is a strategy planning and execution platform for growing multi-team companies (100–1,000 people): one versioned strategy, cascaded to departments and teams, run through objectives, key results, initiatives, check-ins and tasks. Launch is web only, English, EU-hosted, self-serve with import.

| Area | Launch (waves 1–9) | Later |
| --- | --- | --- |
| Strategy foundation | Purpose, vision, mission, pillars, where to play, how we win, horizons and budget, values and guardrails; tabs with edit per tab; History tab | Business plan builder (Q2 2027) |
| Department strategy | Inherit + extend, charter, our part per pillar, stricter guardrails, draft → approved | Separate strategies for legal entities |
| Plan | Pillar → objective → key result → initiative → task; Outline, List, Kanban, Timeline, Columns, Map; live plan + draft, publish | Cycle management, stage gates, simulation mode |
| Strategy tree | Tree, Chart, Matrix, Cascade | — |
| Check-ins and Health | Weekly Friday check-ins, health overview, KPIs, early warnings | AI summaries |
| Home | My dashboard, Team, Department, Organization (tabbed); Inbox; Goals; My work | — |
| Values | Value cards with behaviours, living values, shout-outs | — |
| Templates | Central library: cards, list, kanban | Marketplace |
| Work | Workspaces, sprints, tasks (unified UI) | Jira/Linear/ClickUp sync |
| Integrations | Microsoft 365 calendar | Teams/Slack chat, data sources |
| Strategy map and builder | Plan Timeline and Columns; Strategy map; Map viewer, Contributions, Plan alignment, Dependencies and risks, drill-down; Strategy builder; Framework packs | Simulation mode |
| Meetings and rhythm | Operating rhythm, This week, My week, meetings list and calendar, run a meeting, meeting templates, notes, actions and decisions, issues, weekly scorecard | Live co-editing of notes |
| Governance | Risk register, board and committees, board packs, report templates, investor updates | Guests (external board members) |
| Portfolio and settings | Portfolio (roadmap, capacity fit), Planner, initiative project view, workspace and sprint detail, company templates draft → publish, Overview; Settings: users (invite, CSV import), notifications and weekly digest, KPI data sources | More data source connectors |
| Public site and go-live | Landing page, sign up, sign in, password reset, onboarding, spreadsheet import, Microsoft sign-in, plans and billing, transactional email, permissions audit, monitoring and backups | Mobile layouts |

Out of launch: mobile views, cycles and the strategy loop bar, guests, AI drafting, live co-editing of notes.

## Tech stack and repo setup

Use the standard stack: Next.js (App Router) + TypeScript + Tailwind + shadcn/ui on Vercel, Supabase (Postgres, Auth, RLS, Realtime) in an EU region. GitHub for code; Vercel preview per pull request.

| Layer | Choice | Notes |
| --- | --- | --- |
| Framework | Next.js 15, App Router, React Server Components | Server actions for writes; client components only where interactive |
| Language | TypeScript strict | `noUncheckedIndexedAccess` on |
| Styling | Tailwind + CSS variables for tokens (section 7) | No hard-coded hex outside the token file |
| Components | shadcn/ui as base, wrapped in Betelos components (section 8) | Never use a raw shadcn component in a page |
| Data | Supabase Postgres, generated types (`supabase gen types`) | Migrations in `supabase/migrations` |
| Auth | Supabase Auth, email + Microsoft SSO | Org membership drives RLS |
| State | Server data via React Query; UI state in URL search params | Per-person UI prefs in a `user_prefs` table |
| Validation | Zod schemas shared by forms and server actions | One schema per entity |
| Tests | Vitest (unit), Playwright (e2e) | e2e runs against the seed org |
| Hosting | Vercel (EU functions), Supabase EU | EU data residency |

Repo layout:

```
app/(app)/[org]/...        routes (section 4)
components/betelos/        shared Betelos components (section 8)
components/ui/             shadcn primitives (do not import in pages)
lib/domain/                status, progress, versioning, scope rules (section 6)
lib/db/                    queries, server actions
supabase/migrations/       schema + RLS
supabase/seed.sql          Northwind Group sample org
reference/prototype.html   the prototype (read only)
docs/                      this handover as markdown + decision log
CLAUDE.md                  instructions for Claude Code (section 10)
```

## Information architecture

The app has an icon rail (modules), a section sidebar (pages of the module) and top tabs (views of the page). Every route sits under the organisation slug; the selected unit lives in the URL as `?unit=<id>` so a link opens the same view.

| Rail module | Page | Route | Top tabs / views |
| --- | --- | --- | --- |
| Home | Landing (leaders land on Organization) | `/[org]/home` | My dashboard · Team · Department · Organization (each with dashboard tabs) |
| Home | Inbox | `/[org]/inbox` | List · Board |
| Home | Goals | `/[org]/goals` | List · Kanban; Team goals box by person |
| Home | My work | `/[org]/my-work` | Context ribbon + mentions |
| Strategy | Foundation | `/[org]/strategy/foundation` | Overview · Pillars · Where to play · How we win · Horizons and budget · Values and guardrails · History (company); Overview · Our part · Where we play · How we win · Guardrails · History (department) |
| Strategy | Strategy tree | `/[org]/strategy/tree` | Tree · Chart · Matrix · Cascade |
| Strategy | Plan | `/[org]/strategy/plan` | Outline · List · Kanban · Timeline · Columns · Map |
| Strategy | Check-ins | `/[org]/strategy/check-ins` | Needs attention · All |
| Strategy | Health | `/[org]/strategy/health` | Overview · KPIs · Early warnings · Focus · Check-ins · Key result quality · Decisions |
| Map | Plans, Objectives, Viewer, Cascade, Contributions, Risks | `/[org]/map/[view]` | — |
| Work | Workspaces, Sprints, Tasks | `/[org]/work/...` | Board · List · Timeline |
| Meetings | Meetings, Board | `/[org]/meetings/...` | — |
| Templates | Library | `/[org]/templates` | Cards · List · Kanban |
| Settings | Organization (Structure, Departments, Teams, Users), Frameworks, Integrations | `/[org]/settings/...` | — |

**Unit switch (top bar).** One picker labelled "Switch to" lists the org tree (organisation, departments, companies, teams). It switches the whole app, it is not a filter:

- Foundation shows the unit's strategy: a department shows its own; a team or company shows its department's.
- Strategy tree opens on the unit's branch; Plan, Check-ins, Health and Map get the unit's title ("Sales & Marketing · Plan 2026–2029") and a slim context bar (unit tag, "part of Northwind Strategy", its strategy status, Open strategy, Company view).
- Home jumps to the unit's dashboard; the Department and Team dropdowns on Home drive the same switch.
- Templates and Settings stay organisation-wide.

## Data model

Every table has `id uuid`, `org_id uuid`, `created_at`, `created_by`, `updated_at` and RLS on `org_id`. Department objectives are ordinary objectives with a `unit_id` and a `supports_id`; there is no separate department-objective table.

| Table | Key fields | Relations and notes |
| --- | --- | --- |
| `orgs` | name, slug, framework (`okr`, `ogsm`, `bsc`, custom), terms (labels for pillar/objective/etc.) | One org = one tenant |
| `units` | name, type (`group`, `department`, `company`, `team`), parent\_id, lead\_id, country | Tree. Teams drive sprints, initiatives and scope |
| `members` | user\_id, unit\_id, role (`admin`, `leader`, `member`), status | A person can sit in several units |
| `foundations` | unit\_id (null = company), purpose, vision, mission, charter, status (`none`, `draft`, `sent`, `approved`), version, approver\_id | One per company and per department |
| `foundation_items` | foundation\_id, section (`wtp`, `htw`, `horizon`, `value`, `guardrail`, `our_part`), key, text, value, pillar\_id, sort | Rows for every list in a foundation; department `our_part` keyed by pillar |
| `foundation_versions` | foundation\_id, version, snapshot jsonb, submitted\_by, approved\_by, approved\_at | Written on approve; Compare reads two snapshots |
| `pillars` | name, description, owner\_id, perspective\_id, sort | Company only |
| `objectives` | name, owner\_id, pillar\_id, unit\_id (null = company), supports\_id (company objective), run\_the\_business bool, due | Department objective = `unit_id` set |
| `key_results` | objective\_id, name, owner\_id, baseline, current, target, unit\_label, status, checked\_in bool, history numeric\[\] | Status from check-ins; progress computed (section 6) |
| `initiatives` | objective\_id, key\_result\_id, name, owner\_id, status, progress, start, due, readiness jsonb | Under any objective, company or department |
| `tasks` | initiative\_id, workspace\_id, sprint\_id, name, owner\_id, status, due | Work module |
| `goals` | person\_id, name, kind, key\_result\_id, due, milestones jsonb | Links to company or department key results |
| `check_ins` | target\_type, target\_id, author\_id, status, value, note, week | Weekly Friday cadence |
| `kpis` | name, unit\_label, baseline, value, target, direction, band, link (objective), source jsonb |  |
| `plan_versions` | version, status (`live`, `draft`), snapshot jsonb, published\_by | Whole-plan versioning (live + draft, publish) |
| `events` | entity\_type, entity\_id, unit\_id, actor\_id, at, kind (`edited`, `added`, `removed`, `started`, `sent`, `returned`, `approved`, `withdrawn`), section, field, before, after, version, note | Append-only. Drives History and "what changed" |
| `values` / `shoutouts` | value name, behaviours; shout-out from, to, value\_id, text | Living values |
| `templates` | type, name, description, source, published bool, body jsonb | Company drafts, admins publish |
| `user_prefs` | user\_id, key, value jsonb | Collapsed boxes, chosen views, overview shown/hidden |

**Event log rule:** every write to `foundations`, `foundation_items`, `objectives` (department ones) and `key_results` goes through one server function that diffs before/after and appends `events` rows. Never write those tables directly from a page.

**RLS:** read = member of the org; write foundation of a unit = lead of that unit or org admin; approve = the foundation's `approver_id`; objectives = owner, unit lead or admin.

## Domain rules

Put every rule below in `lib/domain` as a pure function with unit tests; pages never compute status or progress themselves.

**Progress and status**

```latex
\text{KR progress} = \operatorname{clamp}_{0}^{100}\left(\frac{\text{current} - \text{baseline}}{\text{target} - \text{baseline}} \times 100\right)
```

- A completed key result counts as 100. Target equal to baseline gives 0.
- Objective progress = average of its key results; pillar progress = average of its objectives (company and department); plan progress = average of pillars.
- Status is the worst child status: any Off track → Off track; else any At risk → At risk; all Completed → Completed; else On track. Statuses: On track, At risk, Off track, Completed, Not started.
- Initiative status is calculated with an owner override, which needs a reason (logged).
- A key result is always tied to an objective or initiative. Everything is deletable; deleting an objective deletes its key results and initiatives after a confirm.

**Department strategy (inherit + extend)**

- Inherited and locked: company vision, values, horizons and pillars.
- The department owns: charter, its part under each company pillar, its where-we-play and how-we-win against each company choice, its objectives, and guardrails.
- Guardrails can only be stricter. For a guardrail whose name starts with "Minimum", a higher number is stricter; for all others a lower number is stricter. Equal = Same; no company counterpart = New; looser is refused on save with the message "\<name>: a department can only make it stricter".
- Every department objective links to a company objective (`supports_id`) or is marked Run the business; Run the business sits outside the pillars.
- Checks before sending: every pillar has our part; every objective linked or Run the business; guardrails equal or stricter; a charter exists. Send for approval is disabled until all pass.
- Lifecycle: Not started → Draft → Sent → Approved. The approver can Approve or Return with comments (back to Draft); the sender can Withdraw. Editing an approved strategy, or Propose a change, starts version n+1 as a Draft; the approved version stays live until the new one is approved.
- Teams and companies under a department inherit its strategy; they do not have their own foundation at launch.

**Versioning and history**

- Foundations: each approval stores a snapshot in `foundation_versions`; History › Compare diffs any two snapshots or a snapshot and the current draft, section by section.
- Plan: one live version and at most one draft; Publish makes the draft live. The badge compares the whole plan, never a filtered view.
- Every change appends `events` with before and after; approvals, returns, sends and new versions are events too.

**Unit switch**

- The selected unit sets the data scope: objectives owned by the unit's people, the department's own objectives, and the company objectives those support.
- Under a department, Plan shows company objectives first with the department's own objectives nested under the one they support; unlinked ones sit under their pillar with a Not linked tag.
- On the company Plan, department objectives nest under the company objective they support, which shows a "+n dept." count.

## Design system

The navy prototype look is canonical: deep navy rail and overview boxes, white content boxes on a pale grey page, Source Sans 3. Put these values in `app/tokens.css` as CSS variables and map them in `tailwind.config.ts`.

| Token | Value | Use |
| --- | --- | --- |
| `--navy` | #0000A0 | Rail, primary buttons, overview and charter boxes, active tabs, links |
| `--ink` | #14142B | Body text, headings |
| `--t2` | #2E2E45 | Secondary text |
| `--mut` | #46465A | Muted labels, counts |
| `--bd` | #E3E5EC | Borders of boxes and tables |
| `--ibd` | #BFC3D1 | Input and button borders |
| `--bg` | #F6F7FA | Page background |
| `--sel` | #E5E8FF | Selected row, active sidebar item |
| `--soft` | #EDEFF4 | Segmented control track, neutral chips |
| `--on-navy` | #A9CBF2 | Small labels on navy |
| Status On track | bg #E3F5EC · text #0E5E39 · dot #15803D |  |
| Status At risk | bg #FFF3DC · text #8A4B07 · dot #D97706 |  |
| Status Off track | bg #FDE7EA · text #9F1D33 · dot #DC2645 |  |
| Status Completed | bg #E6EEFF · text #00005E · dot #1F3FD1 |  |
| Status Not started | bg #EEF1F7 · text #4A5272 · dot #94A3B8 |  |
| Strategy Draft / Sent / Approved | #FFF6DD on #8A5A00 · #E5E8FF on #0000A0 · #E6F4EC on #15803D | Foundation status chips |

Type: Source Sans 3, body 15 px; page title 28 px / 700; box title 18 px / 700; small caps labels 12 px / 800, letter-spacing .1em, uppercase; table text 14–14.5 px.

Shape and spacing: content boxes radius 12 px, 1 px border, shadow `0 1px 2px rgba(20,20,43,.04)`; cards radius 10–12 px; buttons radius 8 px (square with slightly rounded corners, never pills); one button size per page: 36 px (`sm`), 44 px only for hero actions; spacing on an 8 px grid; page gutter 32 px.

**UI rules (from Tor, binding)**

1. Reuse existing components and pages for similar features; one search bar, one list, one switch. Consistency beats novelty.
2. Filters sit on the same line as search (search + Filter button + toggles + count + action in one bar).
3. Filters are dropdowns on the search line. View switches are segmented buttons with the navy outline, as in the prototype, whatever the number of views.
4. No description line under page titles: title and actions on one line; the description lives in a small help icon next to the page label.
5. No permanent right-hand sidebar; main content uses the full width. Clicking an item highlights it and opens the item detail drawer from the right over the page, as in the prototype.
6. Page layout standard: optional navy overview box with charts (fixed height, double-size option, status links filter the list) + a collapsible content box holding heading, view switch, search bar and data. Overview shown on first visit, then each person's show/hide choice is remembered per page.
7. Lists use the Plan list look (`pltab`): group labels are inline pills in the first cell, not group rows.
8. A box that belongs to the page width is its own content box (for example Team goals below Goals), never nested inside another box.
9. Every overview and home screen follows the Strategy overview layout.
10. English only; no Norwegian strings or locale defaults.

## Component library

Build these once in `components/betelos/` and compose every page from them. The prototype function name is given so Claude Code can read the reference behaviour in `reference/prototype.html`.

| Component | Prototype | Props | Used on |
| --- | --- | --- | --- |
| `AppShell` (rail, section sidebar, top bar, top tabs) | `render`, `navViews` | modules, pages, current, unit | Every page |
| `UnitSwitch` | `scChip`, `scsel` | tree, selected, onSwitch | Top bar |
| `PageHeader` | `header` | kicker, title, help, actions | Every page |
| `ContextBar` | `scStratAfter` | unit, strategyStatus, version | Strategy pages under a unit |
| `OverviewBox` (navy, charts, Hide/Show) | `ovBox`, `ovCtl` | key, tiles/charts, size | Plan, Check-ins, Health, Goals, Home |
| `ContentBox` (collapsible) | `cbox` | key, title, sub, actions, bar, children | All list pages |
| `FilterBar` (search + Filter + toggles + count + action) | `fbar` | placeholder, segs, filters, toggles, count, action, filterSetId | Every list |
| `FilterMenu` | `fbMenu` | filters (label, options, value, onChange), clearAll | From FilterBar |
| `ViewSwitch` (segmented) | `wkSeg` | key, options, value | Any list with views |
| `DataTable` (Plan list look) | `cvTable`, `pltab` | columns, rows, groupPill, sort, rowLink | Plan list, Goals, Inbox, Templates, Tree |
| `KanbanBoard` | `cvBoard` | columns, cards, onMove | Plan, Goals, Inbox, Templates |
| `OutlineTree` | `vOutline`, `orow` | nodes (pillar, objective, KR, initiative, task), fold state, drag | Plan outline |
| `StatusPill` | `pill` | status | Everywhere |
| `StrategyChip` | `dfChip` | `draft`, `sent`, `approved`, `none`, `stricter`, `same`, `new`, `looser`, `not linked`, `run the business` | Foundation, tree |
| `UnitTag` | `stTag` | unit type + name | Tree, plan, context bar |
| `PillarDots` | `stDots` | coverage\[\] | Tree |
| `ProgressBar` | `stBar`, `barH` | value, status | Lists, tree |
| `SectionTabs` (Foundation tabs) | `ftseg` | tabs, value, badges, disabled while editing | Foundation |
| `CharterHero` (navy) | `vDeptFnd` hero | charter, inherited vision/values/horizon (locked) | Department foundation |
| `ApprovalStrip` | `vDeptFnd` strip | status, version, by, approver, failing checks, actions | Department foundation |
| `ApprovalFlow` + `ChecksList` | `dfOverview` | steps, checks with Fix | Foundation overview |
| `PartCards` / `PartMap` | `dfPartCards`, `dfPartMap` | department, editable | Foundation, Map |
| `CompareTable` (company locked vs ours) | `dfWtp`, `dfHtw`, `dfGrHtml` | rows, editable | Foundation |
| `HistoryTimeline` | `fhTimeline` | events, filters (section, person, type) | History tab |
| `VersionCompare` | `fhCompare` | versions, a, b, onlyChanges | History tab |
| `StrategyTree` (Tree/Chart/Matrix/Cascade) | `vStree`, `stTree`, `stChart`, `stMatrix`, `stCascade` | root unit, view, filters | Strategy tree |
| `SummaryTiles` | `dftile` | items (label, big number, line, link) | Tree, Foundation overview |
| `Modal` / `ConfirmDelete` (with move target) | `renderModal`, `mFtDelPil` | title, body, actions | Deletes, forms |
| `Toast` with Undo | `toast` | text, undo | Every write |
| `PersonAvatar` | `av` | person, size | Lists |

Rules: every list page = `PageHeader` + optional `OverviewBox` + `ContentBox` with `FilterBar` and `ViewSwitch`; two lists on one page each get their own `ContentBox` and own `filterSetId`. Every write shows a `Toast` with Undo.

## Page specifications

Each page: what it shows, its parts in order, and the prototype function to read.

### Home

- **Landing:** leaders (org admin, unit leads) land on Organization; others on My dashboard (`homeFor`).
- **Dashboards** My dashboard, Team, Department, Organization share one layout (`dashTabs`): page header with unit dropdown, the Five answers box (status now, what is at risk, where to put effort, what to change, what drives us forward; `orgOv`) scoped to the unit, then dashboard tabs (Team: Overview, Key results, Work, Check-ins, People).
- **Inbox:** `FilterBar` + List/Board view switch; filters type and assignee.
- **Goals:** overview stats in the box header; List or Kanban via `cvTable`/`cvBoard`; status text from progress and deadline; filters kind, status, linked. Below, a separate full-width Team goals box: one row per direct report followed by their goals, own search and Filter.
- **My work:** context ribbon (one line, no wrap) + inline mentions; each mention row has a blue Reply button inside the grey row that opens the thread with the reply box focused. No right sidebar.

### Strategy › Foundation (company)

Header with version chip ("Version 3 · Approved 12 Sep 2026"), navy journey box (past baseline → now → next → summit; years derived from the horizons, base = first horizon year − 1, summit = last horizon end), then the Foundation box with tabs Overview, Pillars, Where to play, How we win, Horizons and budget, Values and guardrails, History. Each tab has its own Edit; deleting a pillar asks where to move its objectives. Values tab: value cards with behaviours, living values and shout-outs.

### Strategy › Foundation (department)

Approval strip → navy charter box (charter + locked company vision, values, horizon now) → Foundation box with tabs:

- **Overview:** four tiles (Our part, Where we play, How we win, Guardrails; click opens the tab), Approval steps (Drafted, Checked, Sent, Approved), checks with Fix buttons, All departments list (click switches unit).
- **Our part:** Cards or Map view; card per company pillar with our part text and the department's objectives (key result, owner, the company objective it supports or a Not linked chip with a Link to… dropdown); Run the business card; + Objective form (pillar, supports, name, key result, start, target).
- **Where we play / How we win:** company column (grey, locked) next to ours.
- **Guardrails:** company value, ours, chip (Stricter, Same, New, Looser — not allowed); add own guardrail.
- **History:** see below.

### History tab (company and department)

Timeline/Compare switch. Timeline: events grouped by day (Today, 28 Nov…), time, icon per kind, who, what, section chip, version, before (red, struck through) → after (green). `FilterBar` with Section, Person, Type. Compare: two version dropdowns (approved versions + current draft), Only changes toggle, section blocks with field / version A / version B, unchanged sections listed under.

### Strategy › Strategy tree

Summary tiles (units, department strategies approved, pillar coverage, objectives not linked) + content box with Tree/Chart/Matrix/Cascade and `FilterBar` (type, strategy status).

- **Tree:** expandable table: unit + type tag, lead, people, strategy (status + version, or Inherits ‹department›), pillar dots, objectives with not linked count, progress bar, status.
- **Chart:** org chart; card top edge = status colour; selected unit outlined.
- **Matrix:** units × pillars; departments show their part, teams their key results there; red cell = department with no part.
- **Cascade:** pillar → company objective → department objectives → team key results; unlinked objectives listed under.
- Clicking a unit switches to it and opens its Foundation. Under a unit, the tree starts at that unit's branch.

### Strategy › Plan, Check-ins, Health

As in the prototype (`vOutline`, `vCheckins`, `vHealth`): navy overview box + content box. Plan shows the live/draft badge with Review changes, Discard draft, Publish. Under a unit the title and context bar change (section 4) and department objectives nest under the company objective they support.

### Templates

Central library with Cards, List and Kanban on the shared list components; filter by type and source; company templates: anyone drafts, admins publish.

## Instructions for Claude Code

Copy the block below into `CLAUDE.md` at the repo root. Build in nine waves; do not start a wave until the previous one's acceptance tests pass.

```markdown
# Betelos — instructions for Claude Code

## Sources of truth
- docs/handover.md (this handover): structure, data model, rules, components.
- reference/prototype.html: behaviour and look. Read the named function before building a feature. Never copy its DOM-string rendering; rebuild with React components.

## Stack
Next.js App Router, TypeScript strict, Tailwind with tokens from app/tokens.css, shadcn/ui wrapped in components/betelos, Supabase (EU) with RLS, Vercel. Zod for every input. React Query for server data.

## Rules
- Reuse components/betelos. Never build a second search bar, list, table, view switch or modal. If something is missing, extend the shared component.
- Pages never compute status, progress or permissions; call lib/domain.
- Every write to foundations, foundation_items, objectives and key_results goes through lib/db/writeWithEvents (diff + events rows).
- English only. No mobile layouts yet (min width 1280).
- The prototype wins on look and behaviour. Item detail drawer from the right on click. Segmented view switches. Filters on the search line. No description under page titles (help icon instead).
- Buttons: radius 8 px, one size per page.
- Every write shows a toast with Undo. Everything is deletable, with a confirm.
- Seed data: supabase/seed.sql (Northwind Group). e2e tests run against it.

## Done means
- Typecheck, lint, unit and e2e tests pass.
- The page matches the prototype at 1440 px (Playwright screenshot attached to the PR).
- No hard-coded colours, no raw shadcn imports in app/.
```

**Build waves**

1. **Foundation of the app:** repo, tokens, `AppShell`, auth, orgs, units tree, members, seed, `UnitSwitch`, `PageHeader`, `ContentBox`, `FilterBar`, `ViewSwitch`, `DataTable`, `StatusPill`, `Toast`, `Modal`. Settings › Organization (Structure, Departments, Teams, Users).
2. **Strategy core:** pillars, objectives (company and department), key results, initiatives, `lib/domain` progress and status, Plan (Outline, List, Kanban), plan versions (live + draft, publish), company Foundation with tabs and edit, events table and `writeWithEvents`.
3. **Cascade:** department foundations (inherit + extend, checks, approval flow, versions), History tab (Timeline, Compare), Strategy tree (Tree, Chart, Matrix, Cascade), unit switch behaviour on every strategy page, Check-ins, Health, KPIs.
4. **Home and people:** dashboards (My, Team, Department, Organization) with Five answers, Inbox, Goals with Team goals, My work, Values and shout-outs, Templates library, Work (workspaces, sprints, tasks), Microsoft 365 calendar.
5. Plan views and strategy map: Plan Timeline and Columns views; Strategy map (Columns, Cascade); Map viewer, Contributions, Plan alignment, Dependencies and risks, drill-down; Strategy builder with checks and suggestions; Framework packs (level names, meetings and scorecard per framework). Prototype: vOutTl, vMapCols, vMapCascade, vMView, vMContrib, vMPlans, vMRisk, vMDrill, vBuilder, vSettings, vFw.
6. Meetings and operating rhythm: Operating rhythm (13-week grid), This week, My week (tasks per day against capacity), meetings list and calendar, run a meeting (agenda, scorecard, KPIs, history), meeting templates editor, Notes, Actions and decisions, Issues (rank and solve), weekly Scorecard. Prototype: vMeetings, vLRhythm, vLWeek, vMyWeek, vCal, vMHist, vTplEdit, vMNotes, vMActions, vIssues, vScorecard.
7. Governance: Risk register (list and matrix, score), Board and committees, Board packs (edit and read mode, who has read), Report templates, Investor updates. Prototype: vRisks, vCommittees, vBoard, vPack, vRtpl, vInvUpd.
8. Portfolio and settings: Portfolio (roadmap and capacity fit), Planner, initiative project view, workspace and sprint detail tabs, company templates draft → publish, Overview dashboard; Settings › Users (invite, CSV import), Notifications (weekly digest and reminders by email, Slack, Teams), Integrations (KPI data sources). Prototype: vPortfolio, vPlanner, vLProj, vWs, vSprints, vHub, vLibrary, vOverview, vAdmin, vDs.
9. Public site and go-live: landing page, sign up, sign in and password reset from the website design canvas (chosen version), onboarding (create organisation, write the foundation, invite leaders), Excel/CSV import, Microsoft sign-in, plans and billing, transactional email, a permissions and RLS audit, monitoring, backups and the go-live checklist.

Working method: one pull request per feature; start each with a short plan in the PR description naming the prototype functions read; attach before/after screenshots. When the prototype and this doc disagree, follow this doc and add the case to `docs/decisions.md`.

## Acceptance criteria and test plan

Each line is one Playwright test against the Northwind seed unless marked unit. Status words are the seed's.

| Wave | Given / when | Then |
| --- | --- | --- |
| 1 | A user switches the top bar to Sales & Marketing on Home | Home shows the Department dashboard for Sales & Marketing; the URL carries `unit` |
| 1 | Two lists on one page | Each has its own search and Filter; filtering one leaves the other unchanged |
| 2 (unit) | KR baseline 45, current 62, target 80 | Progress 49 %; target equal to baseline gives 0 %; Completed gives 100 % |
| 2 (unit) | An objective with one Off track KR among On track ones | Objective status Off track |
| 2 | Editing a plan item | Badge changes from Live · v2 to Draft v3 with a change count; Publish makes v3 live |
| 2 | Deleting a pillar with objectives | Modal asks where to move them; objectives end up under the chosen pillar |
| 3 | Switched to Sales & Marketing, open Foundation | Title "Sales & Marketing strategy 2026–2029", Draft strip, 1 check to fix, Send for approval disabled |
| 3 | Link the unlinked objective via Link to… | Check passes; History shows "Changed Objective · Relaunch the website…" with before and after |
| 3 | Save guardrail "Minimum gross margin" 20 % (company 28 %) | Refused with "a department can only make it stricter"; 31 % saves as Stricter |
| 3 | Send, then approver approves | Status Approved v2; a v2 snapshot exists; Compare v1 vs v2 lists the charter, guardrail and objective changes |
| 3 | Propose a change on an approved strategy | Draft v3 starts; v2 stays live; History shows Started version 3 |
| 3 | Strategy tree, Matrix view at organisation level | Finance row shows No part yet under all four pillars |
| 3 | Strategy tree under Sales & Marketing | Root is Sales & Marketing with Northwind Germany GmbH, Partner channel and Growth DACH below |
| 3 | Plan under Sales & Marketing | Title "Sales & Marketing · Plan 2026–2029"; context bar; "Train every seller on MDR" nested under "Make MDR the default in every deal" |
| 3 | Add initiative to a department objective | Initiative appears under it in Plan and counts in Health |
| 4 | Create a goal | Key result picker lists department KRs labelled "· Sales & Marketing" |
| 4 | Reply on a mention in My work | Thread opens with the reply box focused |

Also on every PR: axe accessibility scan with no serious issues; Playwright screenshots at 1440 × 1000 of every changed page.

### Waves 5–9 acceptance

| Wave | Test | Expected |
| --- | --- | --- |
| 5 | Switch Plan to Timeline, then Columns | Same items and filters as Outline; dates and pillars match the seed |
| 5 | Open Map › Dependencies and risks, click a blocked objective | Drill-down shows what blocks it and its owner |
| 5 | Change the framework pack in Settings | Level names change everywhere; nothing is deleted |
| 6 | Open a weekly meeting from the rhythm grid and run it | Agenda, scorecard and KPIs load; an action added appears in Actions and decisions |
| 6 | Raise an issue, rank it, mark it solved | Moves from Open to Solved with who and when |
| 6 | Plan two tasks in My week over capacity | Load shows above capacity in red |
| 7 | Add a risk with likelihood and impact | Score and matrix position update; sorted by score |
| 7 | Build a board pack from a report template and open read mode | Sections from the template; reads are tracked per member |
| 7 | Publish an investor update | Status Published; shows in the list for that month |
| 8 | Move an initiative in Portfolio beyond team capacity | Capacity fit flags the overloaded month |
| 8 | Invite users from a CSV file | Users created with roles; errors listed per row |
| 8 | Turn on the weekly digest | A preview digest lists priorities, check-ins due and scorecard misses |
| 9 | Sign up, create an organisation, import a spreadsheet | Lands on the foundation with imported objectives and key results |
| 9 | Sign in with Microsoft, reset a password | Both work end to end on the production domain |

## Open decisions and roadmap

These are not settled; Claude Code should build around them and ask before deciding.

- [ ] Product name: Betelos is the working name; a rename is still being considered. Keep the name in one config value.
- [ ] Pricing and plans (Light entry tier) and which features each tier gets.
- [ ] Whether teams get their own foundation, or only inherit their department's.
- [ ] Whether Home › Department's Five answers should read the department's charter and our part.
- [ ] Who approves a department strategy by default (CEO, strategy owner, or a chosen approver per department).
- [ ] Seed membership: Sales & Marketing currently includes Ida L. and Jonas H., so their key results appear in that department's check-ins. Confirm or fix in the seed.

Later (not in launch): cycle management and stage gates, simulation mode, business plan builder (Q2 2027), guests, AI drafting and summaries, Jira/Linear/ClickUp sync, Teams/Slack chat, mobile layouts, separate strategies for legal entities.
