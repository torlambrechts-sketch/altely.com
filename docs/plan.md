# Plan: completing the OKR feature spec (v7, F1–F18)

Goal set by Tor on 2026-12-10: complete the features in `public/specs/okr-feature-spec.html`. We build in the order below, one slice per PR. Tor said not to ask about each change, so every slice follows this plan as its approved spec. Each slice ships the same way:

1. Build it.
2. Run `npm run check`, build, and run e2e (with Undo and axe).
3. Add an entry to `docs/features.md` and take screenshots.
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
| 18 | **Check-in v2**: confidence 1–10, "No change", skip with reason, previous value and expected value shown while typing, "Confidence drop" flag (3+ points) | F6, F7 | `check_ins.confidence`, `skipped`, `skip_reason` | AC9 (flag) |
| 19 | **Key result rules**: direction (increase / decrease), weight 1–3, baseline locked after the first check-in, objective type Committed / Aspirational, progress formula per direction, weighted objective progress | F2, F3, F7 | `key_results.direction`, `weight`; `objectives.kind` | AC4 |
| 20 | **Calculated status and override**: status from progress vs the expected line (on / risk / off thresholds); the owner may override with a reason; the override clears at the next check-in | F7 | `key_results.override_status`, `override_reason` | AC7, AC8 |
| 21 | **Notifications inbox and reminders**: in-app inbox in the top bar (unread count, read / unread); Friday check-in-due and Monday missing reminders by email (cron, weekdays only), team lead told after 2 misses; triggers: confidence drop, status turned risk / off, ask requested / declined, mention; mute per trigger in Settings › Notifications | F12 | `notifications`, prefs | AC18 |
| 22 | **Discussion and kudos**: a thread on objectives, key results and check-ins (Discussion tab), @mentions notify, resolve / reopen, reactions on check-ins, kudos on done key results; team feed on the team view | F18 | `comments`, `reactions` | — |
| 23 | **History tab and Compare**: timeline of events per objective and key result, with type filters; Reports › Compare two dates (values, statuses, changes with before / after, actor, time; dates in the link) | F14 | events (exists) | AC14 |
| 24 | **Reports**: Reports page with Cycle overview, By priority, By team (check-in rate), Trend, Check-in discipline (heat map), Cycle comparison; CSV export | F11 | — | — |
| 25 | **Quality checker**: rule hints while typing (title length, task verbs, no target, target = baseline, limits, no supports link) and an A–D score on objectives | F8 (wave 1) | — | AC11 |
| 26 | **Planning and approval**: approval state per objective (Draft → In review → Approved → Published); Send to review is blocked without a supports link; approve / request changes with a comment; Planning board per unit in the next period; Publish period | F9, F1 | `objectives.approval`, `review_note` | AC2, AC3, AC1 |
| 27 | **Dependencies v2 and alignment**: decline an ask with a reason, which raises the requesting key result's risk flag; Strategy › Alignment matrix (teams × pillars) with coverage ("No OKRs support this") | F5 | `follow_ups.status` + `declined`, `decline_reason` | AC10 |
| 28 | **Mid-cycle review and change requests**: Reviews tab with an auto-drafted mid-cycle page (progress vs expected, at-risk, stale > 14 days, declined asks, confidence trend); target change requests with a reason, approved by the unit lead; markers on the chart | F10 | `change_requests` | AC12 |
| 29 | **Team retrospective and confidence accuracy**: three questions per team at close, plus mid-cycle confidence vs final score | F10 | `retros` | AC13 (close completeness) |
| 30 | **Visibility and roles**: private objectives with a reason (owner, unit lead, admins); board viewer role sees only company OKRs; trash for 30 days with restore | F13, F2 | `objectives.visibility`, `deleted_at` | AC15, AC16, AC24 |
| 31 | **Suggested edits**: people without edit rights suggest a new title; the owner accepts or declines; the decision is logged | F2 | `suggestions` | AC21 |
| 32 | **Health metrics**: up to 8 per unit with green / amber / red thresholds, checked in on Friday, 4-week trend, a red-for-2-weeks hint | F16 | `health_metrics`, `health_checkins` | — |
| 33 | **OKR library**: templates by function and priority type, "Start from template" in New objective | F17 | `templates` (seeded) | — |
| 34 | **OKR import**: CSV with column mapping, preview with errors per row, import as drafts | F15 (wave 1) | — | AC17 |
| 35 | **Cycle settings**: check-in day, custom length (4–26 weeks), "added late" flag, .ics calendar download | F1 | org settings | — |
| 36 | **Team planning session**: look back, ideas, dot voting (3 each), top ideas to drafts, confidence poll | F9 (P14, UF11) | session tables | — |
| 37 | **Board pack**: company OKRs review laid out to print or save as PDF | F11 (UF9) | — | — |
| 43 | **Initiatives**: Strategy › Initiatives (status, tasks, hours, next milestone, linked key results), workload per person, team capacity; a key result's Work with Link work / New initiative, "Work done, outcome not moving", blocked count; Send to review blocked when nothing links the objective to strategy or work; "Linked initiatives" as a progress source | F4 | `initiatives`, `kr_initiatives`, `units.capacity_hours` | AC3 |
| 44 | **Fast check-ins**: "Check in on all" on Home › Me with one Submit all and one Undo; back-dated check-ins up to 14 days with effective date and entry time | F6 (P4, UF4) | `check_ins.effective_on` | AC5, AC6 |
| 45 | ✅ **More views** (shipped with the board override AC27 and description merge AC20): Timeline (objectives on a time axis by due date), Columns (owner / team columns), per-person view memory | F2 | user prefs | AC26, AC28–30 |
| 46 | ✅ **Map canvas**: objectives and key results as a pan/zoom tree with supports links, filters and focus | F5 | — | AC31–38 |
| 47 | ✅ **Objective details**: description with per-field merge on concurrent edits, co-owners, tags, level; KR due date and cadence; milestone and range metric types | F2, F3 | `objectives.description`, `co_owners`, `tags`; `key_results.due_on`, `cadence` | AC20 |
| 48 | ✅ **Kanban and states**: drag objectives between statuses with an override reason; cycle Closing state; annual cycles; review states and decisions; asks "Delivered" | F1, F5, F7, F10 | status/state enums | AC27 |
| 49 | ✅ **Shared key results and peer feedback**: one key result shared by several teams with shares; peer feedback requests on a check-in; board-viewer report link | F3, F18, F13 | `kr_shares`, `feedback` | AC22–24 |
| 50 | ✅ **Reports v2**: filters, saved and shared reports, weekly digest email, follow an objective | F11, F12 | `saved_reports`, `follows` | — |
| 51 | ✅ **Org settings v2**: terminology (Objective/Goal…), status thresholds, templates save and publish | F17, F19 | org settings | — |
| 52 | ✅ **More integrations**: Excel import, Google Sheets, HubSpot, Salesforce sources, Slack inline check-ins, write API, SSO | F15, F13 | — | — |
| 53 | ✅ **List and alignment views** (spec P2, P3): Outline first among the OKR views, group by team / owner / status, Cards view, CSV export, bulk owner edit; Alignment Tree and Chart views beside the Matrix; Foundation discussion | P2, P3, F5 | — | — |
| 54 | ✅ **Page anatomy** (spec v15): page tabs are pages, one toolbar view switch, Display (group by strategic priority / team / owner / status, sort, fields), Export in ⋯, selection bar with Bulk edit, no section sidebar; spec listener Action | AC39–AC42, P2 | — | — |
| 55 | ✅ **Ask Altely + one toolbar**: Ask Altely (search and questions, Ctrl+K), inbox in the top bar, page toolbar on Follow-up, Inbox, Reports, Initiatives, Cycle stages; Off track between check-ins, publish activates the cycle, key-result overwrite guard | AC1, AC7, AC20, AC39, AC40 | — | — |
| 56 | ✅ **Spec audit, second pass**: target change effective date and approver inbox, close needs every decision, Compare actors and check-ins, reminders at 09:00 local, live Timeline | AC12, AC13, AC14, AC18, AC28 | 0033 | — |
| 57 | ✅ **Reviews and sessions**: published quarterly review for board viewers, planning session Submit with approver inbox, Map search and status filter, team check-in mode | AC24, AC25, AC31, F6 | 0034 | — |

## Not in this MVP
The spec marks these as later: mobile layouts, guest access, performance reviews. Configuration Tor sets in Vercel:
- `CRON_SECRET`: runs the daily data sync, reminders and the weekly demo re-seed.
- `ANTHROPIC_API_KEY` (optional): drafts come from Claude instead of the rules.
