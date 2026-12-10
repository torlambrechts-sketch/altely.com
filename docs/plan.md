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

## Not in this MVP (each needs an outside service or key Tor has to choose)
- **Jira / Linear sync and data connectors (BI, spreadsheets):** need an app registration and tokens per service.
- **Microsoft 365 / Google calendar events:** need an app registration; the `.ics` download covers subscribing today.
- **True realtime co-editing (live cursors, merged typing):** needs a realtime service (e.g. Liveblocks). Presence and the session timer poll every 2 seconds instead, and a stale edit is refused.
- **Claude drafts in production:** built; set `ANTHROPIC_API_KEY` in Vercel to switch the drafts from rules to Claude.

Slices 36–37 (planning session, board pack) and 38–40 (Slack/Teams webhooks and the public API, presence and the session timer, drafted OKRs and summaries) came off this list. Each item left can become its own slice once its service is chosen.
