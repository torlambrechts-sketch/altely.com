# OKR feature: tasks (build plan, F1–F20)

Each slice names the acceptance criteria (OKR-AC-nn) it satisfies; each e2e test names the ID it proves.

Goal set by Tor on 2026-12-10: complete the features in `docs/features/okr/requirements.md` (published as `public/specs/okr-feature-spec.html`). We build in the order below, one slice per PR. Tor said not to ask about each change, so every slice follows this plan as its approved spec. Each slice ships the same way:

1. Build it.
2. Run `npm run check`, build, and run e2e (with Undo and axe).
3. Add an entry to `docs/shipped.md` and take screenshots.
4. Migrate live if the schema changed, merge, and check live.

Every slice is the smallest version that meets the spec's acceptance criteria (ACs).

## Already shipped (features 0–17)
- **Cycles (F1):** quarters, start next period, history, carry-over.
- **Objectives and key results (F2/F3):** create and edit, owners, contributors, supports link.
- **Check-ins (F6):** value, status, note.
- **Status (F7):** status from the check-in.
- **Follow-ups and asks (F5, part):** accepted and done, with email.
- **Close and grade (F10, part).**
- **Strategy views (F5/F11, part):** Home overview, Strategy, Outline, Kanban.

## Slices, in build order

| # | Slice | Spec | Data | Acceptance |
|---|---|---|---|---|
| 18 | **Check-in v2**: confidence 1–10, "No change", skip with reason, previous value and expected value shown while typing, "Confidence drop" flag (3+ points) | F6, F7 | `check_ins.confidence`, `skipped`, `skip_reason` | OKR-AC-09 (flag) |
| 19 | **Key result rules**: direction (increase / decrease), weight 1–3, baseline locked after the first check-in, objective type Committed / Aspirational, progress formula per direction, weighted objective progress | F2, F3, F7 | `key_results.direction`, `weight`; `objectives.kind` | OKR-AC-04 |
| 20 | **Calculated status and override**: status from progress vs the expected line (on / risk / off thresholds); the owner may override with a reason; the override clears at the next check-in | F7 | `key_results.override_status`, `override_reason` | OKR-AC-07, OKR-AC-08 |
| 21 | **Notifications inbox and reminders**: in-app inbox in the top bar (unread count, read / unread); Friday check-in-due and Monday missing reminders by email (cron, weekdays only), team lead told after 2 misses; triggers: confidence drop, status turned risk / off, ask requested / declined, mention; mute per trigger in Settings › Notifications | F12 | `notifications`, prefs | OKR-AC-18 |
| 22 | **Discussion and kudos**: a thread on objectives, key results and check-ins (Discussion tab), @mentions notify, resolve / reopen, reactions on check-ins, kudos on done key results; team feed on the team view | F18 | `comments`, `reactions` | — |
| 23 | **History tab and Compare**: timeline of events per objective and key result, with type filters; Reports › Compare two dates (values, statuses, changes with before / after, actor, time; dates in the link) | F14 | events (exists) | OKR-AC-14 |
| 24 | **Reports**: Reports page with Cycle overview, By priority, By team (check-in rate), Trend, Check-in discipline (heat map), Cycle comparison; CSV export | F11 | — | — |
| 25 | **Quality checker**: rule hints while typing (title length, task verbs, no target, target = baseline, limits, no supports link) and an A–D score on objectives | F8 (wave 1) | — | OKR-AC-11 |
| 26 | **Planning and approval**: approval state per objective (Draft → In review → Approved → Published); Send to review is blocked without a supports link; approve / request changes with a comment; Planning board per unit in the next period; Publish period | F9, F1 | `objectives.approval`, `review_note` | OKR-AC-02, OKR-AC-03, OKR-AC-01 |
| 27 | **Dependencies v2 and alignment**: decline an ask with a reason, which raises the requesting key result's risk flag; Strategy › Alignment matrix (teams × pillars) with coverage ("No OKRs support this") | F5 | `follow_ups.status` + `declined`, `decline_reason` | OKR-AC-10 |
| 28 | **Mid-cycle review and change requests**: Reviews tab with an auto-drafted mid-cycle page (progress vs expected, at-risk, stale > 14 days, declined asks, confidence trend); target change requests with a reason, approved by the unit lead; markers on the chart | F10 | `change_requests` | OKR-AC-12 |
| 29 | **Team retrospective and confidence accuracy**: three questions per team at close, plus mid-cycle confidence vs final score | F10 | `retros` | OKR-AC-13 (close completeness) |
| 30 | **Visibility and roles**: private objectives with a reason (owner, unit lead, admins); board viewer role sees only company OKRs; trash for 30 days with restore | F13, F2 | `objectives.visibility`, `deleted_at` | OKR-AC-15, OKR-AC-16, OKR-AC-24 |
| 31 | **Suggested edits**: people without edit rights suggest a new title; the owner accepts or declines; the decision is logged | F2 | `suggestions` | OKR-AC-21 |
| 32 | **Health metrics**: up to 8 per unit with green / amber / red thresholds, checked in on Friday, 4-week trend, a red-for-2-weeks hint | F16 | `health_metrics`, `health_checkins` | — |
| 33 | **OKR library**: templates by function and priority type, "Start from template" in New objective | F17 | `templates` (seeded) | — |
| 34 | **OKR import**: CSV with column mapping, preview with errors per row, import as drafts | F15 (wave 1) | — | OKR-AC-17 |
| 35 | **Cycle settings**: check-in day, custom length (4–26 weeks), "added late" flag, .ics calendar download | F1 | org settings | — |
| 36 | **Team planning session**: look back, ideas, dot voting (3 each), top ideas to drafts, confidence poll | F9 (P14, UF11) | session tables | — |
| 37 | **Board pack**: company OKRs review laid out to print or save as PDF | F11 (UF9) | — | — |
| 43 | **Initiatives**: Strategy › Initiatives (status, tasks, hours, next milestone, linked key results), workload per person, team capacity; a key result's Work with Link work / New initiative, "Work done, outcome not moving", blocked count; Send to review blocked when nothing links the objective to strategy or work; "Linked initiatives" as a progress source | F4 | `initiatives`, `kr_initiatives`, `units.capacity_hours` | OKR-AC-03 |
| 44 | **Fast check-ins**: "Check in on all" on Home › Me with one Submit all and one Undo; back-dated check-ins up to 14 days with effective date and entry time | F6 (P4, UF4) | `check_ins.effective_on` | OKR-AC-05, OKR-AC-06 |
| 45 | ✅ **More views** (shipped with the board override OKR-AC-27 and description merge OKR-AC-20): Timeline (objectives on a time axis by due date), Columns (owner / team columns), per-person view memory | F2 | user prefs | OKR-AC-26, OKR-AC-28–30 |
| 46 | ✅ **Map canvas**: objectives and key results as a pan/zoom tree with supports links, filters and focus | F5 | — | OKR-AC-31–38 |
| 47 | ✅ **Objective details**: description with per-field merge on concurrent edits, co-owners, tags, level; KR due date and cadence; milestone and range metric types | F2, F3 | `objectives.description`, `co_owners`, `tags`; `key_results.due_on`, `cadence` | OKR-AC-20 |
| 48 | ✅ **Kanban and states**: drag objectives between statuses with an override reason; cycle Closing state; annual cycles; review states and decisions; asks "Delivered" | F1, F5, F7, F10 | status/state enums | OKR-AC-27 |
| 49 | ✅ **Shared key results and peer feedback**: one key result shared by several teams with shares; peer feedback requests on a check-in; board-viewer report link | F3, F18, F13 | `kr_shares`, `feedback` | OKR-AC-22–24 |
| 50 | ✅ **Reports v2**: filters, saved and shared reports, weekly digest email, follow an objective | F11, F12 | `saved_reports`, `follows` | — |
| 51 | ✅ **Org settings v2**: terminology (Objective/Goal…), status thresholds, templates save and publish | F17, F19 | org settings | — |
| 52 | ✅ **More integrations**: Excel import, Google Sheets, HubSpot, Salesforce sources, Slack inline check-ins, write API, SSO | F15, F13 | — | — |
| 53 | ✅ **List and alignment views** (spec P2, P3): Outline first among the OKR views, group by team / owner / status, Cards view, CSV export, bulk owner edit; Alignment Tree and Chart views beside the Matrix; Foundation discussion | P2, P3, F5 | — | — |
| 54 | ✅ **Page anatomy** (spec v15): page tabs are pages, one toolbar view switch, Display (group by strategic priority / team / owner / status, sort, fields), Export in ⋯, selection bar with Bulk edit, no section sidebar; spec listener Action | OKR-AC-39–OKR-AC-42, P2 | — | — |
| 55 | ✅ **Ask Altely + one toolbar**: Ask Altely (search and questions, Ctrl+K), inbox in the top bar, page toolbar on Follow-up, Inbox, Reports, Initiatives, Cycle stages; Off track between check-ins, publish activates the cycle, key-result overwrite guard | OKR-AC-01, OKR-AC-07, OKR-AC-20, OKR-AC-39, OKR-AC-40 | — | — |
| 56 | ✅ **Spec audit, second pass**: target change effective date and approver inbox, close needs every decision, Compare actors and check-ins, reminders at 09:00 local, live Timeline | OKR-AC-12, OKR-AC-13, OKR-AC-14, OKR-AC-18, OKR-AC-28 | 0033 | — |
| 57 | ✅ **Reviews and sessions**: published quarterly review for board viewers, planning session Submit with approver inbox, Map search and status filter, team check-in mode | OKR-AC-24, OKR-AC-25, OKR-AC-31, F6 | 0034 | — |
| 58 | ✅ **Side windows to v17** (w-side-objective, w-side-kr, w-side-history, w-form-discussion): 600 px floating side window and modal, ‹ › ⤢ ✕, status line, key result tabs Overview · Check-ins · Work · History · Discussion, footer Edit target / Check in and Share / Follow / Add key result, History by day with Since and Compare, suggested target edits | OKR-AC-04, OKR-AC-08, OKR-AC-12, OKR-AC-14, OKR-AC-19, OKR-AC-21 | — | — |
| 58b | ✅ **Forms in the side window** (w-form-objective, w-form-kr, w-form-checkin, w-form-dependency): new / edit objective with a live quality box (grade A–D, ✓ checks, ! hints), new / edit key result with a metric switch and a live preview line, weekly check-in for all due key results with a 1–10 confidence scale, ask another team with a "What they will see" preview; actions pinned in the footer | OKR-AC-05, OKR-AC-11 | — | — |
| 59 | ✅ **Cycle wave 1: history, snapshots, fixes** (cycle evaluation, spec v18): log cycle settings changes and automatic steps (auto-Closing, trash purge) with actor "system"; Settings › OKRs › Cycle › History; start and close snapshots of each period; Session looks back at the current period; "Start planning session" button text on Home › My team; unlinked count on the coverage strip; Start next period warns and lists ungraded objectives instead of blocking | F1, F9, F10 | `period_snapshots`; events actor "system" | OKR-AC-13, OKR-AC-46–OKR-AC-52 |
| 60 | ✅ **Cycle wave 2: one view of the cycle**: Execution › Cycle › Overview (stage, days left, on pace, scope change since start, timeline, readiness per team; the scope chart was left out); Planning lists every team with the planning deadline; close readiness for every team; carry-over chains | F1, F9, F10 | — | OKR-AC-53–OKR-AC-56 |
| 61a | ✅ **Tasks, first part** (F19): `tasks` table (one parent: initiative or key result; owner, due date, status To do · Doing · Blocked · Done, blocked reason, order) through `writeWithEvents` with Undo; initiative side window tabs Overview · Tasks · Discussion with quick add, groups by status, tick to complete, Blocked asks a reason; key result Work tab lists its own tasks, its initiatives' counts and task completion beside the key result (progress unchanged); initiative counts calculated from tasks; the shared Show switch (`ShowLevels`) on Execution › Table (default Objectives · Key results, remembered per person) | F19, F4 | — | OKR-AC-57, OKR-AC-58, OKR-AC-59 (Execution), OKR-AC-68 |
| 61b | **Tasks, second part** (F19): the Show switch on the other list pages and views (Cards, Timeline, Kanban by task status; count of the lowest level); migrate Follow-up actions to tasks; collaborators on a task | F19 | 61a | OKR-AC-59, OKR-AC-67 |
| 62 | **Tasks: working together** (F19): ask for help on a task, initiative or key result to a person or a team (asks extended), accept joins the task, decline needs a reason; Blocked asks "Who can unblock this?" and creates the request; blocked tasks on the key result and in the team check-in; join a task as collaborator; discussion threads (F18) on tasks and initiatives | F19, F18 | 61 | OKR-AC-60, OKR-AC-61, OKR-AC-63, OKR-AC-64 |
| 63 | **Tasks: my work and the team** (F19): Home › Me › My work (check-ins due and tasks due this week, overdue first, complete in place); Home › My team › Help wanted (open requests from and to the team; anyone can offer help); initiative updates to the initiative, the team feed and the weekly digest | F19, F12, F16 | 62 | OKR-AC-62, OKR-AC-65, OKR-AC-66 |
| 64 | ✅ **Correctness fixes from the v22 review**: edits saved per field, so a field someone else changed meanwhile survives and only the same field changed by both is refused (OKR-AC-20); confidence ≤ 4 makes a key result at risk (design.md); expected progress runs to the key result's due date; the missed-reminder week follows the check-in day; publishing the whole cycle tells everyone (F9); board viewers cannot comment, react or resolve; deleting a person is logged with Undo; tree groups and History sections remember open or closed (PLAT-AC-45); texts moved to `lib/strings.ts` | F7, F9, F12, F18 | — | OKR-AC-20, PLAT-AC-45 |
| 65 | ✅ **Teams: the team page** (F20, spec v23): Teams in the rail; All teams list; team page with Overview (reuses Home › My team), OKRs (the Execution list scoped to the team, Show default Objectives · Key results), Work (initiatives and tasks, Show default Initiatives · Tasks, Ours · Contributing · All), Help wanted (F19 list) and Members (read only; editing stays in Settings); Home › My team opens your team's page. Until 62/63 and 66: Help wanted shows the existing asks between teams, and Contributing comes from task owners' teams | F20, F19 | 61a | OKR-AC-69, OKR-AC-70, OKR-AC-71, OKR-AC-72, OKR-AC-73, OKR-AC-76, OKR-AC-79 |
| 66 | **Teams: contributing teams** (F20): `initiative_teams` (team, contact, what they deliver) through `writeWithEvents` with Undo; initiative side window Overview shows owning and contributing teams; contributing members add, take and complete tasks and comment, status and close stay with the owning team; a task shows for the owning team and the doer's team; no task without a parent | F20, F4, F19 | 65 | OKR-AC-74, OKR-AC-75, OKR-AC-77, OKR-AC-78 |

## Not in this MVP
The spec marks these as later: mobile layouts, guest access, performance reviews. Configuration Tor sets in Vercel:
- `CRON_SECRET`: runs the daily data sync, reminders and the weekly demo re-seed.
- `ANTHROPIC_API_KEY` (optional): drafts come from Claude instead of the rules.


## Delivery roadmap

![Delivery roadmap · 3 waves, proposed gates](../../../public/specs/okr/roadmap.png)

Each wave ends with a proposed gate; no dates are set yet, so the bands show order, not time.