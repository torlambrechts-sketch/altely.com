# Spec review v23

Review of the Altely OKR specification at version 23 (main, commit `21d5b97`), on 12 December 2026. This is a review only: no spec file or app code was changed. The spec files are generated from Tor's spec document, so every fix below belongs there.

**What was read:**
- `CLAUDE.md`;
- `docs/platform/` (README, collaboration, design-system/*);
- `docs/features/okr/` (README, requirements, design, screens, tasks, changelog, research);
- `docs/screens/README.md` and all 63 wireframes;
- `docs/shipped.md`;
- `public/specs/okr-feature-spec.html` and `public/specs/hub/`;
- the code (`app/`, `lib/`, `db/schema/`, `components/betelos`, `e2e/`).

**Which code was checked.** The code is main plus the unmerged pull request [torlambrechts-sketch/altely.com#97](https://github.com/torlambrechts-sketch/altely.com/pull/97), which adds slice 61a (tasks) and slice 65 (Teams pages). The "done" marks for those two slices exist only in that pull request.

**Evidence labels.** Each claim is marked:
- **O** (Observed): seen in a file, with file and line;
- **I** (Inferred): concluded, not seen directly.

**Not checked:**
- Nothing was run: no app, no tests, no axe. Built status comes from reading code and test bodies.
- Whether the PNG images match the HTML wireframes.
- Whether the hub was generated from this exact commit (it carries no stamp).
- Tor's source spec document and the live altely.com page.
- Every server action line by line (sampled).
- Each component's own loading and error states.

## Verdict

**Ready with fixes for work already built. Not ready for the remaining F19/F20 slices (61b, 62, 63, 66).**

AC IDs, AC text and screen IDs agree across the markdown, the spec HTML and the hub, and every wireframe is catalogued. Five blockers stop the next slices:
- `design.md` has no data model for F19 or F20.
- Help requests, asks and dependencies are three overlapping models.
- AC68 cannot be tested against the progress formula.
- Rights on contributing-team tasks are undefined.
- AC75 refers to initiative check-ins, which do not exist.

The platform navigation still has no Teams. The version number disagrees between the byline (23) and the changelog (25).

## Findings

Severity: **blocker** (cannot build or test as written), **major** (a builder would get it wrong or a doc contradicts another), **minor** (wording, consistency, polish). "Check" is the number from the review brief. Paths are relative to the repository; `req` = `docs/features/okr/requirements.md`.

### Blockers

| ID | Sev | Check | File and section | Issue | Suggested fix | Basis |
|---|---|---|---|---|---|---|
| R-01 | blocker | 2 | `req` F19 l.269, OKR-AC-68 (l.1028); `design.md` l.38; `req` F4 l.242 | AC68: tasks don't move key result progress "unless its progress source is initiatives". The initiatives source is "share of linked initiative milestones done" (`design.md` l.38). Tasks are in no formula, so the exception cannot be built or tested. F15 (l.848) also allows "progress from issue completion", which is not a progress source in F3 (l.207). | Decide: tasks never move progress (drop the clause), or the initiatives source counts task completion (update `design.md` l.38, F4, F15). | O |
| R-02 | blocker | 2, 5 | `req` F19 l.270, OKR-AC-61 (l.1021); F5 l.394–395; OKR-AC-10 (l.982); UF6 l.917–921; `design.md` l.20; `db/schema/okr.ts` l.105–118 | **One concept, three models.** F5 dependency (Requested → Accepted / Declined → Delivered; a decline flags risk), F19 help request ("reuses follow_ups kind ask"; accept adds a collaborator; a decline only tells the asker), and `follow_ups` in code (open / accepted / done / declined). The gaps:<br>• It is undefined whether a declined help request flags risk (AC10).<br>• Help requests have no Delivered state.<br>• "Collaborator" has no meaning for initiatives or key results, which have contributors.<br>• `follow_ups.key_result_id` is NOT NULL and the only target is `to_unit_id`, so F19 targets (task, initiative, person) do not fit. | Choose one name, one table and one state machine. Define what Accept does for each target type. List the new columns: `task_id`, `initiative_id`, `to_person_id`, a nullable `key_result_id`, and a check for exactly one target. | O |
| R-03 | blocker | 2, 6 | OKR-AC-75 (l.1035), OKR-AC-74, OKR-AC-77; F20 l.313; F13 table l.807–817 | **Rights on contributing-team tasks are undefined.**<br>• "Take" a task is not defined.<br>• Edit, reassign and delete rights on tasks are missing.<br>• It is unclear whether the owning team may change tasks a contributing team created.<br>• AC77 lets a member of any team own a task on another team's initiative without being a contributing team.<br>• F20 does not repeat AC74's rule on who adds a contributing team.<br>• F13 has no initiative or task rows. | Add Initiative and Task rows to F13 (create, edit, assign, take, complete, delete × owner, collaborator, owning team, contributing team, other). Define "take" as "assign to me". | O |
| R-04 | blocker | 2 | OKR-AC-75, F20 l.313 | "Status, check-ins, close and delete stay with the owning team". Initiatives have no check-ins; F19 l.274 defines initiative *updates*. | Say "updates", or define initiative check-ins. | O |
| R-05 | blocker | 1, 5 | `docs/features/okr/design.md` (whole file; l.7 "Nine tables", lists 10); `docs/platform/README.md` l.14 | **design.md was never updated for F19 or F20**, and the platform data-model.md is "To be written".<br>• Missing: `initiatives`, `tasks`, task collaborators, `initiative_teams`, initiative updates, help-request fields, comments, reactions, follows, notifications, shares, suggestions, change requests, snapshots.<br>• `kr_link.target_type` still includes `task` (l.17), a second way to tie a task to a key result besides the F19 parent.<br>• CLAUDE.md asks for approved data before code, so slices 61b, 62, 63 and 66 have no data spec. | Add the F19/F20 entities with `org_id`, event history and Undo rules, and remove `task` from `kr_link`. | O |

### Major

| ID | Sev | Check | File and section | Issue | Suggested fix | Basis |
|---|---|---|---|---|---|---|
| R-06 | major | 4, 7, 10 | `docs/platform/design-system/navigation.md` l.9, 17, 25–46 (rail, navigation model, pages, "Where each feature lives"); `anatomy.md` item 1 / l.7; spec HTML l.758, 773, 810 | The platform rail is still Home · Strategy · Execution · Follow-up · Reports. It has no Teams, no Teams tabs or routes, no F19/F20 rows, and still says "Follow-up actions and asks". F20 (`req` l.311, 336) and OKR-AC-69 put Teams in the rail; `components.md` l.38–39 already names team pages; the code has a Teams module (`lib/nav.ts` l.34). CLAUDE.md says features never redefine platform rules. | Add Teams (position, All teams, team page tabs, routes, breadcrumb) and F19/F20 rows to `navigation.md` and `anatomy.md`. | O |
| R-07 | major | 4 | F20 (`req` l.310–311, 336–337); OKR-AC-72, OKR-AC-79; `docs/screens/README.md`; `screens.md` l.1181–1279 | The team page tabs **OKRs** and **Help wanted** have no catalogue row, no `screens.md` section and no wireframe. Only Overview, Work and Members do. | Add `w-team-okrs` and `w-team-help`, or catalogue rows that point to the reused screens. | O |
| R-08 | major | 4 | `w-home-team`, `w-home-team-work`, OKR-AC-70 (l.1030), `w-team-overview`; F19 l.271, `req` l.298 | Home › My team has three candidate screens. AC70 says it opens the team page (`w-team-overview`), but F19 and `w-home-team-work` still put Help wanted on Home › My team. | Mark `w-home-team` and `w-home-team-work` as superseded by the team page, or say which state each shows. | O |
| R-09 | major | 4 | `w-home-me` vs `w-home-me-work` | Same tab, two different main boxes ("My key results" vs "My work") and signal cards. Nothing says which replaces which, or whether both appear. | State the current Home › Me and the box order. | O (which supersedes: I) |
| R-10 | major | 4 | `w-team-checkin`; OKR-AC-60; F19 l.290; OKR-AC-70, OKR-AC-71; F20 l.332 | The team check-in is still drawn under Home › My team (breadcrumb, tabs Company · My team · Me, rail without Teams). It shows no blocked tasks, which AC60 requires; the `screens.md` content row omits them too. | Redraw under Teams › team. Add blocked tasks to the text and the wireframe. | O |
| R-11 | major | 4 | `w-team-overview`; `screens.md` "Team page · Overview" content; F20 l.315 | "Initiative updates, including initiatives we contribute to" is in the text but not drawn. | Add an Initiative updates box. | O |
| R-12 | major | 2, 4 | `components.md` l.20–39 (Show switch) vs `screens.md` Toolbar rows (Company OKRs l.122/142, Initiatives l.182, Execution l.224, Columns, Cards/Kanban/Timeline, Planning ~l.262, Close l.304, Follow-up l.366/386); `req` List views l.113–132 | The Show defaults are consistent in requirements (F19 l.267, AC59, AC72, AC73) and drawn correctly. But the `screens.md` toolbars leave out Show and the count everywhere except l.1096 and l.1236. List views never mentions Show. CLAUDE.md tells builders to read only the row, the section and the layout file, so they will miss Show. `components.md` l.39 excludes Home tabs, yet AC70 makes Home › My team the team page. | Add "Show (default …)" and the count to each toolbar row and to List views. Say that Home › My team uses the team page tabs. | O |
| R-13 | major | 4 | `components.md` ("Views follow the lowest level shown"); `w-exec-cards`, `w-exec-timeline`, `w-exec-kanban`; `screens.md` Cards/Timeline; `req` List views ~l.117 | With Show = Objectives · Key results, Kanban shows key result cards (follows the rule). Cards and Timeline show objectives (break it), and requirements still says Kanban has objective cards. Planning board, Close table and Columns view also ignore the Show level. | Decide whether views follow Show; then align the wireframes, `screens.md` and List views. | O |
| R-14 | major | 4 | `w-init-workload` vs `w-strategy-initiatives`; PLAT-AC-41; `components.md` (Strategy › Initiatives default Initiatives) | The Show switch disappears when switching from Table to Workload. A view change must keep the toolbar. | Keep "Show: Initiatives" in the Workload toolbar (disabled if it has no effect). | O |
| R-15 | major | 2 | `design.md` l.54, 56 vs `req` F7 l.86 | Status rules differ. Design adds "Not started only under 2 weeks" and "At risk if confidence ≤ 4" (shipped in slice 64); F7 has neither. F7 has a "Closed" status that design lacks. | Make F7 and `design.md` match. | O |
| R-16 | major | 2 | `design.md` l.78 vs OKR-AC-13 (l.985), F1 l.750, 762 | "A closed cycle is read-only" vs late grading in a closed period. | Add the late-grading exception to rule 6. | O |
| R-17 | major | 2 | OKR-AC-01 (l.973) vs F9 l.468 | AC01: publishing makes every OKR Published. F9: later approvals publish one by one, so unapproved OKRs stay unpublished. | "Every approved OKR". | O |
| R-18 | major | 2 | F9 l.463 vs l.475, OKR-AC-23 (l.995) | The planning state chain has no "Peer feedback"; l.475 and AC23 use it. | Add it to the chain. | O |
| R-19 | major | 2 | OKR-AC-62 (l.1022) vs OKR-AC-79 (l.1039), OKR-AC-70; OKR-AC-50 (l.1010) | AC62 (Help wanted on Home › My team) duplicates AC79 now that AC70 makes Home › My team the team page. AC50's page also moved. | Merge AC62 into AC79 and re-anchor AC50 to the team page. | O |
| R-20 | major | 2 | OKR-AC-57 (l.1017) vs OKR-AC-78 (l.1038) | Both require exactly one parent. AC78 sits in slice 66, after tasks exist in slice 61. | Merge AC78 into AC57 / slice 61. | O |
| R-21 | major | 2 | F6 l.443; `req` l.509; OKR-AC-67 (l.1027); OKR-AC-70, F20 data l.321 | **Paths that may create a task with no parent:**<br>• check-in next steps become tasks "on the linked initiative", but a key result may link only to a priority (F3 l.208);<br>• F10 review "actions" have no parent rule;<br>• AC67 migrates follow-up actions but says nothing for actions without a key result;<br>• the "doing team" of a person in several teams is undefined. | Give the fallback parent for each path and the multi-team rule. | O (fallback gaps: I) |
| R-22 | major | 2 | OKR-AC-67 (l.1027) | "WHEN tasks are released" is not a system event; the AC also bundles an unrelated clause about ask targets. | "WHEN the task migration runs". Split the ask part into its own AC. | O |
| R-23 | major | 3 | `tasks.md` l.70 (slice 65) | Slice 65 depends on 61 only, so the chain is 61 → 62 → 63 and 61 → 65 → 66, not 61 → 62 → 63 → 65 → 66. Its AC79, AC71 and AC76 use lists built in 62/63 (I). As built, slice 65 shows existing asks in their place (O). | Make 65 depend on 63, or move AC79 to 63. | O / I |
| R-24 | major | 3 | `tasks.md` (all rows) | **17 ACs sit in more than one slice** (map under "Traceability" below). Slices 22, 24, 32, 33, 35, 36, 37, 50, 51, 52 and 53 name no AC. | Give each AC one owning slice; mark the others "re-verified". | O |
| R-25 | major | 3, 9 | `tasks.md` l.50, 58, 59 (slices 46, 54, 55); e2e `map.spec.ts` l.36, 56, 69, 98, 111; `okr-views.spec.ts` l.17, 80, 162, 187; `close.spec.ts` l.42, 46; `company.spec.ts` l.9; `docs/shipped.md` (slices 46, anatomy, v16, Ask Altely) | Slices and tests cite OKR-AC-34…45 (or bare AC34–AC45). Those IDs no longer exist (`req` l.1005–1006 jumps 33 → 46); they are PLAT-AC-34…45 (`components.md` l.93–97, `anatomy.md` l.46–52). | Rename them to PLAT-AC-nn. | O |
| R-26 | major | 3 | `tasks.md` (column use) | Slices 54–58b put AC IDs in the Spec column (Acceptance "—"). Slices 62–66 put dependencies in the Data column. There is no "Depends on" column; slices 18–60 state no dependencies. | Move IDs to Acceptance; add a "Depends on" column. | O |
| R-27 | major | 3, 9 | `tasks.md` rows 18–44 | No ✅ on slices that `shipped.md` logs as shipped, on main and in PR 97. | Mark them done. | O |
| R-28 | major | 1 | `req` F4 l.232–258 | F4 has no AC, no Data section and no "Not now". Slice 43 uses OKR-AC-03, which is tagged F3. | Add F4 ACs (counts, signal, initiatives source), data and Not now. | O |
| R-29 | major | 1 | `req` F1–F18 | No feature F1–F18 has a "Not now" section (only F19 and F20). Most have no Data section of their own. | Add "Not now" to each; point Data to `design.md`. | O |
| R-30 | major | 8, 10 | `changelog.md` l.9 (row 25) vs spec HTML l.88 ("Version 23"); `tasks.md` l.66, 69, 70; `screens.md` l.1089, 1189; `req` l.741, 753 | **Two version schemes.**<br>• The changelog's newest row is 25 (F20), and it calls the Show switch v24 and F19 v22.<br>• The byline, the commit, `tasks.md` and the inline labels call F20 v23.<br>• The gap of 2 comes from changelog rows 18–19, which never had "spec vNN" commits. | Pick one scheme and regenerate the HTML and the hub. | O |
| R-31 | major | 6 | F13 matrix `req` l.807–817 vs `lib/domain/permissions.ts` l.10, `lib/db/checkInCore.ts` l.50 | The spec lets Admin, CEO and the unit lead check in. `canCheckIn` allows only the owner and contributors. | Align code or spec. | O |
| R-32 | major | 6 | F13 matrix ("KR owner – own KR") vs `lib/db/okrEditActions.ts` l.241, 267 | Editing or deleting a key result requires `canEditObjective`, so a key result owner who is not the objective owner cannot edit their own key result. | Add the KR owner to the rule, or change the matrix. | O |
| R-33 | major | 6 | UF6 `req` l.920 vs `lib/domain/followUps.ts` l.12, 15; `lib/db/okrActions.ts` l.103–104, 121 | The spec says the other team's lead accepts or declines. The code lets any member do it and takes no Actor, so viewers and commenters who are members are not excluded. F19 does not say who answers a request to a team. | Decide (e.g. any non-read-only member), state it in F19, and pass the Actor in. | O |
| R-34 | major | 6 | F13 matrix; F4; F19; F20 | **Writes with no role rule:**<br>• initiative create / edit / delete;<br>• task add / edit / delete / join;<br>• help ask / accept / decline / offer;<br>• post an initiative update;<br>• remove or edit a contributing team;<br>• resolve a thread;<br>• grant an access request;<br>• write a retro, publish a review;<br>• saved reports, annotations, follow;<br>• manage health metrics.<br>Code has rules for some (`canManageInitiative`, `canAddTask`, `canEditTask`, `canWriteRetro`, `canPublishReview`) that the spec never states. | Extend the F13 matrix with these rows. | O |
| R-35 | major | 5, 7 | `design.md` l.76 (check-ins append-only) vs `components.md` l.57 (Undo on every check-in); `lib/db/checkInCore.ts` l.70 | The spec contradicts itself. In code, Undo of a check-in hard-deletes the row. | Decide: Undo writes a correction, or append-only allows a short Undo window. Record it in `design.md`. | O |
| R-36 | major | 5, 7 | `design.md` l.77 ("everything deletable … soft for 30 days") vs `req` F2 l.171 | Design says everything is soft-deleted; F2 limits that to objectives with check-ins. Code hard-deletes tasks, initiatives and comments (`taskActions.ts` l.91, `discussionActions.ts` l.89). | Narrow rule 5 or add trash for the others. | O |
| R-37 | major | 5 | `lib/db/writeWithEvents.ts` l.78–85; `req` F14 l.635 | `undo()` logs only `update` ops. Undoing an insert or a delete writes no event, though F14 requires an event for every create and delete. | Log a "removed" / "added" event with section "undo". | O |
| R-38 | major | 5 | `design.md` l.13–22 vs `db/schema/*` | **Table and field names differ** between spec and schema:<br>• tables: okr_cycle / periods, key_result / key_results, checkin / check_ins, okr_event / events, kr_link / kr_initiatives, dependency / follow_ups, kr_contributor / kr_contributors + kr_shares;<br>• fields: baseline / start_value, effective_date / effective_on.<br>Design stores current value, confidence and override on the key result, while code derives them from check-ins. `checkin.blocker` and `skipped_reason` have no columns. | Add a spec name → table.column mapping, or rename. | O |
| R-39 | major | 5 | `req` F19 Data l.280; `db/migrations/0045_tasks.sql` (PR 97) | Tasks have "collaborators", but nothing says how they are stored, and the table has none. AC61, AC63 and AC65 depend on it. | Specify `task_collaborators(task_id, person_id)`, tracked, with `org_id`. | O |
| R-40 | major | 5 | `req` F19 l.274, 282; F20 l.320 | Initiative updates (author, text, help needed, time) have no table name, no event or Undo rule and no schema. `initiative_teams` has no rule for remove or edit. | Name both tables, with `org_id`, events and permissions. | O |
| R-41 | major | 7 | All platform docs | "Confirm before every delete" is only in CLAUDE.md. No platform doc or feature F1–F20 states it. | Add to `components.md`: "Delete always asks first (ConfirmDelete)". | O |
| R-42 | major | 4, 7 | `components.md` l.55–56 (DetailDrawer 440 px, Modal 560 px), `visual-style.md` l.75–76, `anatomy.md` l.15 vs `screens.md` ~l.739 and every `w-side-*` / `w-form-*` (600 px) | Side window, modal and side panel sizes conflict. | One value per token (`--size-drawer`, `--size-modal`), with the docs pointing to it. | O |
| R-43 | major | 9 | `tasks.md` l.66 (PR 97), `docs/shipped.md` l.797 vs l.803 | Slice 61a claims OKR-AC-57, but its result includes "in the owner's My work", which is not built; the same entry admits it. | Mark AC57 partial; finish it in slice 63. | O |
| R-44 | major | 9 | `tasks.md` l.71 (PR 97), `app/[org]/teams/page.tsx` l.95–101, `lib/db/teams.ts` l.92–99 | Slice 65 counts AC73 and AC79 as met, but:<br>• Help wanted shows F5 asks (no person target, no Offer help, due date instead of "since when");<br>• Contributing is derived from task owners, so "what it delivers" is missing.<br>The row also still says "Help wanted (F19 list)". | Mark AC73 and AC79 partial until slices 63 and 66. | O |
| R-45 | major | 9 | `lib/db/trash.ts` l.14–22; `docs/shipped.md` ~l.719 | AC48: the 30-day purge runs only when someone opens Trash, so with no visitor nothing is purged or logged. `shipped.md` describes it as a job. No test. | Run it from the daily cron; add a test. | O |
| R-46 | major | 9 | `e2e/cycle-wave-1.spec.ts` l.50–68; `lib/db/periods.ts` l.56–64 | AC47 is tested through the admin's manual step (actor Tor), not the daily job with actor "system" and source "job". | Test `autoClosePeriods` (or the cron route) and the event's actor and source. | O |
| R-47 | major | 9 | e2e (whole suite) | No e2e test names AC1, AC4, AC8, AC9, AC14 or AC18. AC1's whole-cycle publish → Active and AC18's Monday reminder and lead escalation have no e2e at all. `initiatives.spec.ts` l.46 (titled AC3) never checks the blocker. No test covers AC19 presence in a side window. | Add the IDs to existing tests and add the missing tests (see the coverage table). | O |

### Minor

| ID | Sev | Check | File and section | Issue | Suggested fix | Basis |
|---|---|---|---|---|---|---|
| R-48 | minor | 1, 10 | `req` l.43, 45; `docs/features/okr/README.md` l.7; spec HTML l.4189; hub `features/okr/index.html` l.59 | "Eighteen features" / "F1–F18"; there are 20. The Execution header (l.111) lists F2, F3, F4, F8 although F19 and F20 sit under it, and F20 belongs under Teams. | "Twenty", F1–F20; add a Teams section. | O |
| R-49 | minor | 1 | `req` l.1054–1058 | Three open questions (individual OKRs; approver for a team under two departments; back-loaded curve in wave 1) conflict with decided rules in F2 l.159 and F7 l.85. No TBD or TODO markers elsewhere. | Resolve them or link each to a decision. | O |
| R-50 | minor | 1 | F5, F8, F11, F12, F14, F15, F18; F16, F17 | Thin ACs: one AC each for F5, F8, F11, F12, F14, F15; F18's only AC (AC21) is tagged F2. **No AC at all for F16 and F17.** F12, F13, F15, F17 and F18 have no purpose line. | Add ACs and purpose lines. | O |
| R-51 | minor | 2 | OKR-AC-31–33 | Tagged F7 but describe the Company OKRs Map. | Tag to "Company OKR views". | O |
| R-52 | minor | 2 | AC13 (F1 l.801 and F10), AC18 (F6 l.450 and F12), AC21 (F18 l.680, tagged F2), AC24 (F11 and F13); AC19, AC20 ("All"); AC25 (UF11) | Features list ACs they do not own. Some ACs have no feature. | Each feature lists only its own ACs. | O |
| R-53 | minor | 2 | AC03, AC12, AC50, AC57, AC59, AC68, AC69, AC70, AC71, AC78 | **Vague results or missing locations:**<br>• AC03: where the block shows.<br>• AC12: where the request arrives.<br>• AC50: "anywhere".<br>• AC57: is the due date mandatory in quick add?<br>• AC59, AC69: too many clauses.<br>• AC68: format of "completion beside".<br>• AC70: how a person "picks which".<br>• AC71: "what moved".<br>• AC78: UI or server. | Tighten each, splitting AC59 and AC69. | O |
| R-54 | minor | 2 | F20 l.312 vs F2 l.159–161 | "Every objective belongs to one team", but objectives can be company, department or individual. | "One owning unit". | O |
| R-55 | minor | 2 | F7 l.87 vs OKR-AC-08 (l.980) | The override "expires … unless renewed" vs "clears at the next check-in". | Align, including the renewal path. | O |
| R-56 | minor | 2, 4 | `req` List views l.113–125 vs `screens.md` Execution and `w-execution` | Requirements: 5 views, one called "List", chain objectives → key results → initiatives. Screens and wireframe: 7 views (adds Heat map and Map), "Table", chain down to Tasks. Heat map and Map have no wireframe. AC26 and AC30 still say "List". | Update List views; use "Table"; draw or drop Heat map and Map. | O |
| R-57 | minor | 4 | `docs/screens/README.md` (all 63 rows, legend l.10); hub screens index | Every row says "Spec v17", including the F19 and F20 screens. | Set status per row. | O |
| R-58 | minor | 4 | 59 of 63 wireframes | Only `w-teams-all`, `w-team-overview`, `w-team-work` and `w-team-members` show Teams in the rail; `req` l.337 accepts this until redraw. `w-side-initiative-teams` is itself an F20 screen without Teams. Builders who read only the catalogue row will not see l.337. List in "Wireframes whose rail lacks Teams" below. | Redraw, or add the note to the catalogue. | O |
| R-59 | minor | 4 | `w-execution`, `w-exec-*`, `w-form-*`, `w-side-*` ("14 shown"); Company OKRs ("18 shown"); `w-team-work` ("3 initiatives"); `w-exec-states` (14 in empty state) | Counts break the "count the lowest level shown" rule (`components.md`). `w-cycle-planning`, `w-cycle-close`, `w-follow-me`, `w-follow-all` and `w-strategy-initiatives` show no count. | 10 / 16 shown; 0 in the empty state; add counts. | O |
| R-60 | minor | 4 | `w-team-overview`, `w-team-work`, `w-team-members` | **Team page header and kicker differ from the text:**<br>• Kicker: org · period in the wireframes, "Teams · department · lead" in `screens.md`.<br>• Headers differ from "As the team page": Work has New initiative, Members has no Follow, Overview has a different action order.<br>• Filter label "Ours and contributing" instead of "Ours · Contributing · All" (AC73).<br>• `screens.md` "Team page · Work" cites AC72; it should be AC73 and AC77. | Align text and wireframes. | O |
| R-61 | minor | 4 | `w-side-initiative-tasks`; `w-side-initiative-teams` | Initiative tasks: no Join control (the text says "Join on any task"), and an extra "Mine and all" select. Initiative teams: the tasks column reads "0 of 1" against the text's "done / open". | Align. | O |
| R-62 | minor | 4 | `w-follow-me`, `w-follow-all` | Show: Tasks, but rows say "My actions" and "Action or ask" with states Open / Done, instead of task statuses (F19 l.274). | Use task wording and statuses. | O |
| R-63 | minor | 4 | `w-form-dependency` vs `w-form-help` | Two forms ask a team for help, with different destinations (Follow-up › For me vs Inbox + Help wanted). Tied to R-02. | Merge them or state the difference. | O |
| R-64 | minor | 4 | `w-strategy-alignment` (Matrix / Tree) vs F5 (Tree, Chart, Matrix) vs `navigation.md` (Tree · Chart) | Views differ across three documents. | Pick one set. | O |
| R-65 | minor | 4 | Views offered in view switches but never drawn | Execution: Heat map, Map. Alignment: Tree. Initiatives: Kanban. Follow-up: Kanban. Library: Table. All teams: Cards. Team Work: Kanban, Timeline. | Draw them or note they reuse the shared view. | O |
| R-66 | minor | 4 | `req` "Screens:" and "Where it lives" lines | Legacy names with no matching screen:<br>• P-codes such as "Team › OKRs (P9)" and "OKRs › OKR library (P12)";<br>• Team › Rhythm, Work module, Meetings agendas, Settings › OKRs › Approvals and permissions, Settings › Notifications (l.718; the screen is Inbox › Settings);<br>• screen names: Confidence history and spread, Coverage matrix, Check-in rate by team and week, Confidence accuracy, Progress trend, Health metrics panel, Inbox Monday digest.<br>Several screens are never named by ID: Settings (8), Strategy Foundation and History, 7 Reports tabs, `w-init-workload`, `w-team-checkin`. | Map every name to a screen ID. | O |
| R-67 | minor | 4 | Wireframe headers | ⋯ buttons, a team picker (`w-reports-board`) and Display buttons (`w-reports-compare`, `w-teams-all`) are drawn but not in the text. Missing from the drawings: the minimap on `w-strategy-company-map`, the Unit field on `w-form-kr`, and priority type on `w-cycle-library` cards. | Align text and wireframes. | O |
| R-68 | minor | 4 | Demo data | `w-settings-teams` (Sales & Marketing lead Mona Olsen, 8 people, 4 teams, "Corporate") vs `w-teams-all` and `w-team-members` (lead EB / Emma Berg, 7 members, 6 teams, "Group functions"). Also `w-home-team` "1 of 3 on track" vs 4 key results, and `w-exec-timeline` 5 objectives vs 4. | Use one demo set. | O |
| R-69 | minor | 4 | `w-team-checkin`; `w-teams-all` | Step controls sit in the box, but the text puts them in the toolbar. All teams has no empty state, drawn or specified. | Align; specify the empty state. | O (empty state: I) |
| R-70 | minor | 5 | `req` F12 l.691–704; `screens.md` Inbox › Settings ~l.425–431; `lib/domain/enums.ts` | **No notification triggers for F19/F20:** help request received or declined, joined as collaborator, task comment or status, contributing team added. AC61, AC63 and AC74 need them. Also `COMMENT_ON` has no `task`, and follows cover objectives only. | Add trigger rows and enum values. | O |
| R-71 | minor | 5 | `lib/db/actions.ts` l.38, 50, 59, 69–70, 92–93, 163–164, 178 | `addUnit`, `deleteUnit`, `setPersonRole`, `setPersonHomeUnit` and `invitePerson` write tracked tables with no events. Lines 69, 163–164 and 178 filter without `org_id`. (Code, not spec.) | Route through `writeWithEvents`; add org filters. | O |
| R-72 | minor | 5 | `design.md` l.22, 61 vs `lib/db/writeWithEvents.ts` l.57, 63, 73 | Design says reasons are stored as events. `events.note` holds the row title; reasons live on domain rows. | Say where reasons are stored. | O |
| R-73 | minor | 5 | `db/schema/okr.ts` l.275–277; `db/migrations/0045_tasks.sql` | The typed initiative count columns remain, though F19 says they are replaced. AC78 is enforced only by Zod: no DB CHECK. | Drop the columns; add CHECK `(initiative_id IS NULL) <> (key_result_id IS NULL)`. | O |
| R-74 | minor | 6 | CLAUDE.md ("permissions … in lib/domain/permissions.ts") | `permissions.ts` has 6 functions. About 30 more `can*` rules live in other domain files. | Re-export them from `permissions.ts`, or reword the rule. | O |
| R-75 | minor | 6 | `collaboration.md` l.18; F13 l.829–830; F7 | No code found for:<br>• a lead raising a member to contributor for one cycle;<br>• a lead opening drafting rights for planning week (code has only an org-wide switch);<br>• challenging an override. | Schedule them or mark them "later". | I |
| R-76 | minor | 7 | `req` l.131; platform docs; `app/` | "Empty, loading and error states (shared rules)" are defined nowhere. No feature but List views mentions them. There is no `loading.tsx`, `error.tsx` or `not-found.tsx` under `app/`. | Define the states in `components.md`. | O |
| R-77 | minor | 7 | `components.md` l.53; AC27, AC28 | A visible focus ring is defined only for Field. Kanban and Timeline drag have no keyboard path; only MapCanvas has one. | Add focus and keyboard rules. | O |
| R-78 | minor | 7 | `visual-style.md` l.28, 37, 51, 73; `req` l.27, 51, 559 | Navy overview tokens and "navy overview box" text remain, although `anatomy.md` l.12 says no navy boxes. Kicker colour #1F3FD1 is not a token. The page tabs list is out of date. | Remove in the next version. | O |
| R-79 | minor | 7 | `screens.md` F19/F20 component lists | Names not in the catalogue: HelpRequestCard, TeamChip, QuickAdd, PersonOrTeamPicker, PersonPicker, TeamPicker, DateField, SideWindow, CommentThread, SuggestedEdit. `components.md` l.17 names a HeatMatrix that does not exist; two hand-written heat tables exist (`Alignment.tsx` l.21, `overview/Charts.tsx` l.168). | Map each name to a shared component. | O |
| R-80 | minor | 7 | Platform | Undo is undefined for sends that can't be taken back (publish-cycle notifications, kickoff email, Slack share). | State that these confirm first instead of offering Undo. | O |
| R-81 | minor | 8 | **cycle / period / quarter** | "Cycle" in F1, F9, AC01, AC13. "Period" in `req` l.745–765, AC47, AC49, AC52, AC53, `tasks.md` l.35 ("Publish period"), and in `navigation.md` (Period picker, Settings › Periods). `req` l.798 says "cycle picker". | One term (cycle) in user text. | O |
| R-82 | minor | 8 | **dependency / ask / help request** | Five terms:<br>• dependency (F5 l.384–395, UF6, F12 l.697, 703, `design.md` l.20);<br>• ask (F19 l.276, 281; `tasks.md` l.30, 36, 37, 52);<br>• help request (F19 l.270, AC60–62, AC79);<br>• Request help (l.919);<br>• Help request to another team (l.410).<br>F20 l.315, 328 say "asks and help requests" as if they were two things. | One user-facing term (see R-02). | O |
| R-83 | minor | 8 | **team / unit / department** | "Unit" in F2, F9, F11, F13, AC55, `design.md`, `tasks.md`. "Team" in F19 and F20. F20 l.320 says "team (unit)". | Define once; use "team" in UI text. | O |
| R-84 | minor | 8 | **Other terms** | collaborator (tasks) vs contributor (objectives and key results) vs contributing team (initiatives). "KR" vs "key result". Singular table names in `design.md` vs plural in `tasks.md`. "organisation" vs "Organization". "OKRs › OKR library (P12)" vs "Execution › Cycle › Library". "Project" appears only in research (fine). No non-English text (O). `research.md` l.25 has a citation marked "cited from memory" (unverified). | Normalise; verify the citation. | O |
| R-85 | minor | 10 | `changelog.md` rows 22–25 | No commit reference, though the header (l.5) says every row has one. | Add 0a6c31f, 8125b23, 948636c, 21d5b97. | O |
| R-86 | minor | 10 | hub `shipped.html` l.184, 642; hub `changelog.html` l.105; spec HTML l.147 | `<next period>`, `<text>` and `w-\<page>` are emitted unescaped, so the browser hides them; one shows a stray backslash. | Escape `<` and `>` in the generator. | O |
| R-87 | minor | 3 | `tasks.md` l.55, l.14; slices 38–42 | Slice 51 cites "F17, F19", but F19 is now Tasks. Slice numbers 38–42 are missing, and "features 0–17" uses a different numbering. PLAT-AC-43 and 44 have no slice. | Fix the references; explain the gap. | O |
| R-88 | minor | 9 | `docs/shipped.md` ("Spec audit, second pass"; slice 64) | It says Start next period "refuses" while decisions are missing, but slice 59 changed this to warn and proceed. The slice 64 claim that tree groups remember open/closed (PLAT-AC-45) has no e2e for Outline or Inbox. | Add a "superseded" note; add the test. | O |
| R-89 | minor | 9 | `lib/db/taskActions.ts` l.23–27 | The initiative parent is not checked with `canSee`, while key results are. | Add the check if initiatives can be private. | I |

**Checks that passed (O):**
- All 63 wireframes are in the catalogue, have a `screens.md` section and match the hub; no broken links or images.
- Filters always sit on the same line as search.
- The Show defaults that are drawn are correct: Execution, Planning, Close and Company OKRs show Objectives · Key results; team Work shows Initiatives · Tasks; Initiatives shows Initiatives; Follow-up shows Tasks; there is none on Home, Settings or All teams.
- The 67 AC texts match between `requirements.md` and the spec HTML.
- Every tenant table has `org_id` NOT NULL (`db/schema/app.ts` l.9–15).
- New code uses `t()` from `lib/strings.ts`.
- No non-English text.

### Wireframes whose rail lacks Teams (59)

- **Cycle:** w-cycle-close, -library, -planning, -session, -trash
- **Execution:** w-exec-cards, -kanban, -states, -tasks, -timeline; w-execution, w-execution-columns
- **Follow-up:** w-follow-all, w-follow-me
- **Forms:** w-form-change, -checkin, -dependency, -discussion, -help, -kr, -objective, -override, -share
- **Home:** w-home-company, -me, -me-work, -team, -team-work
- **Inbox:** w-inbox, w-inbox-settings
- **Initiatives and page regions:** w-init-workload, w-page-regions
- **Reports:** w-reports-board, -compare, -cycles, -overview, -review, -saved, -teams
- **Settings:** w-settings-departments, -integrations, -okrs-cycle, -okrs-import, -periods, -structure, -teams, -users
- **Side windows:** w-side-history, -initiative-tasks, -initiative-teams, -kr, -objective
- **Strategy:** w-strategy-alignment, -company-map, -company-rows, -foundation, -history, -initiatives
- **Team:** w-team-checkin

Teams is shown (between Execution and Follow-up) only on w-teams-all, w-team-overview, w-team-work and w-team-members. (O)

## Traceability (check 3)

- **OKR-AC IDs:** 67, numbered 01–33 and 46–79. IDs 34–45 moved to PLAT-AC-34…45 (O).
- **ACs with no slice:** none (O).
- **ACs in more than one slice (17):** each AC is followed by its slices.
  - 01: 26, 55
  - 03: 26, 43
  - 04: 19, 58
  - 05: 44, 58b
  - 07: 20, 55
  - 08: 20, 58
  - 11: 25, 58b
  - 12: 28, 56, 58
  - 13: 29, 56, 59
  - 14: 23, 56, 58
  - 18: 21, 56
  - 20: 45, 47, 55, 64
  - 21: 31, 58
  - 24: 30, 49, 57
  - 27: 45, 48
  - 28: 45, 56
  - 31: 46, 57
- **Slices with no AC:** 22, 24, 32, 33, 35, 36, 37, 50, 51, 52, 53.
- **Slices naming IDs that do not exist:** 46 (OKR-AC-34–38), 54 (OKR-AC-39–42), 55 (OKR-AC-39, 40).
- **Dependencies on main:** 62 → 61, 63 → 62, 65 → 61, 66 → 65. Slice 65 does not depend on 63 (R-23). On main, slice 61 is one row; PR 97 splits it into 61a ✅ and 61b.

## Feature completeness (check 1)

| F | Purpose and behaviour | Data | Screens | ACs | Not now |
|---|---|---|---|---|---|
| F1 | yes | in design.md only | yes | yes | no |
| F2 | yes | yes (fields) | yes | yes | no |
| F3 | yes | yes (fields) | yes | yes | no |
| F4 | yes | **no** (no initiatives table anywhere) | thin | **no** | no |
| F5 | yes | in design.md only | yes | thin (AC10) | no |
| F6 | yes | in design.md only | yes | yes | no |
| F7 | yes | design.md formulas | yes | yes (AC31–33 mis-tagged) | no |
| F8 | yes | n/a | yes | thin (AC11) | no |
| F9 | yes | no | yes | yes | no |
| F10 | yes | in design.md only | yes | yes | no |
| F11 | yes | no | yes | thin (AC24, shared) | no |
| F12 | thin (no purpose line) | no | yes | thin (AC18, shared) | no |
| F13 | thin (no task or initiative rows) | no | yes | yes | no |
| F14 | yes | design.md okr_event | yes | thin (AC14) | no |
| F15 | thin | no | yes | thin (AC17) | no |
| F16 | yes | no | yes | **no** | no |
| F17 | thin | no | yes | **no** | no |
| F18 | thin | no | yes (no flows) | thin (AC21 is F2's) | no |
| F19 | yes | yes (not in design.md) | yes | yes | yes |
| F20 | yes | yes (not in design.md) | thin (two tabs undrawn, stale rail) | yes | yes |

All O. Wave 2 and 3 deferrals sit inline (`req` l.358–359, 433, 826, 845–850) rather than in "Not now" sections.

## AC coverage (check 9)

**Status rules:**
- **Built:** the trigger and result are in code and an e2e test exercises them.
- **Partly:** code without a test, or a test that covers only part of the AC.
- **Not built:** no code for the trigger or result.

"Done" is the slice's ✅ on main / in PR 97. Slices 18–44 have no ✅ in either version, although `shipped.md` logs them (R-27). All rows are O unless marked I.

| AC | Title | Slice(s) | Done main / PR | Status | Evidence | Gap |
|---|---|---|---|---|---|---|
| 01 | Publish cycle → Active, all published, owners told | 26, 55 | 55 ✅ | partly | `lib/db/approvalActions.ts` l.117–145; `lib/domain/initiatives.test.ts` l.36–43; `e2e/planning.spec.ts` ~l.55 | The e2e publishes 2 objectives while drafts remain, so the period never becomes Active; the owner notice is not asserted; no test names AC1 |
| 02 | No supports link → Send to review disabled | 26 | — | built | `lib/domain/approval.ts` l.11; `e2e/planning.spec.ts` l.15 | — |
| 03 | KR without work can't leave Draft | 26, 43 | — | partly | `approval.ts` l.14–16; `approvalActions.ts` l.89; unit `initiatives.test.ts` l.27, 31 | `e2e/initiatives.spec.ts` l.46 (titled AC3) never asserts the blocker |
| 04 | Baseline locks at first check-in, lock icon | 19, 58 | 58 ✅ | partly | `lib/db/okrEditActions.ts` l.239; `components/betelos/home/Okr.tsx` l.282; `e2e/okr-edit.spec.ts` l.117; `spec-gaps.spec.ts` l.57 | The first check-in trigger is not exercised; the icon is not asserted; no AC ID |
| 05 | Submit all ×5 | 44, 58b | 58b ✅ | partly | `lib/db/okrActions.ts` l.33; `e2e/checkin-all.spec.ts` l.15 | Uses n ≥ 1 rows, not 5; events, other pages and team feed not asserted |
| 06 | Back-dated check-in | 44 | — | partly | `lib/db/checkInCore.ts` l.56–66; `checkin-all.spec.ts` l.39 | The chart position is not asserted |
| 07 | 30 points behind → Off track everywhere | 20, 55 | 55 ✅ | partly | `lib/db/home.ts` l.141; `e2e/kanban.spec.ts` l.19 | Only Kanban is checked |
| 08 | Override reason, marker, clears at next check-in | 20, 58 | 58 ✅ | partly | `checkInCore.ts` l.53; `home.ts` l.166; `e2e/checkin.spec.ts` l.68 | Clearing is not tested; no AC ID |
| 09 | Confidence drop ≥3 → lead alerted | 18, 21 | — | built | `checkInCore.ts` l.89–90; `e2e/inbox.spec.ts` l.45 | No AC ID in the title |
| 10 | Declined dependency → reason, risk flag | 27 | — | built | `e2e/dependencies.spec.ts` l.14 | — |
| 11 | Task-like title hint | 25, 58b | 58b ✅ | built | `e2e/quality.spec.ts` l.14 | — |
| 12 | Target change request | 28, 56, 58 | 56/58 ✅ | built | `e2e/changes.spec.ts` l.15, l.45 | The marker position is not asserted |
| 13 | Close: scores, decisions, carry-over, late grading | 17, 29, 56, 59 | 59 ✅ | partly | `lib/domain/grading.ts` l.21–23; `e2e/cycle-wave-1.spec.ts` l.50; `carry.spec.ts` l.10 | Late grading, Draft copies and every KR scored are untested; `grading.ts` l.23 is broader than the AC (I) |
| 14 | Compare two dates: before, after, actor, time | 23, 56, 58 | 56 ✅ | partly | `e2e/history.spec.ts` l.44 | Actor and time not asserted; no AC ID |
| 15 | Private link → nothing shown | 30 | — | built | `e2e/visibility.spec.ts` l.18 | — |
| 16 | Delete → trash 30 days, restore | 30 | — | built | `visibility.spec.ts` l.78 | — |
| 17 | CSV import preview | 34 | — | built | `e2e/okr-import.spec.ts` l.23 | — |
| 18 | Missed check-in: Monday 09:00 local; lead after 2nd miss | 21, 56, 64 | 56/64 ✅ | partly | `lib/domain/notify.ts` l.24–27; unit tests | Only the Friday reminder has an e2e (`inbox.spec.ts` l.63) |
| 19 | Presence avatar within 2 s | 39, 42, 58 | 58 ✅ | partly | `components/betelos/templates/DetailDrawer.tsx` l.31–32, 96; `lib/domain/presence.ts` l.2 | No side-window presence e2e; `connectors.spec.ts` l.25 (titled AC19) tests live refresh |
| 20 | Concurrent edits kept, per field | 45, 47, 55, 64 | ✅ | built | `e2e/views.spec.ts` l.138, 166; `spec-gaps-2.spec.ts` l.116 | — |
| 21 | Suggested edit: accept or decline, logged | 31, 58 | 58 ✅ | partly | `e2e/suggestions.spec.ts` l.16 | Decline is untested |
| 22 | Shared KR: shares and roll-up | 49 | ✅ | built | `e2e/shares.spec.ts` l.16, 41 | — |
| 23 | Draft set shared: peers comment, can't edit | 49 | ✅ | partly | `shares.spec.ts` l.51 | Seeded state only; no peer comment, no edit refusal |
| 24 | Board viewer sees company only | 30, 49, 57 | ✅ | built | `visibility.spec.ts` l.67; `drafts.spec.ts` l.65 | `/share/<token>` has no e2e |
| 25 | Planning session submit | 36, 57 | 57 ✅ | built | `e2e/session.spec.ts` l.15 | — |
| 26 | View switch keeps search and filters | 45, 54 | ✅ | built | `views.spec.ts` l.14; `okr-views.spec.ts` l.17; `spec-gaps-2.spec.ts` l.157 | — |
| 27 | Kanban drop asks for a reason | 45, 48 | ✅ | built | `views.spec.ts` l.101 | — |
| 28 | Timeline drag changes due date | 45, 56 | ✅ | built | `views.spec.ts` l.35 | — |
| 29 | Columns: Team → objectives → KRs | 45 | ✅ | partly | `views.spec.ts` l.59 | "Only Sales objectives" not asserted |
| 30 | Shared link opens view, grouping, filters | 45 | ✅ | partly | `views.spec.ts` l.14 | Grouping not checked |
| 31 | Map: tree, same filters | 46, 57 | ✅ | built | `e2e/map.spec.ts` l.18; `okr-views.spec.ts` l.51 | — |
| 32 | No team: red count, dashed card, banner | 46 | ✅ | partly | `components/betelos/strategy/CompanyMap.tsx` l.82; `map.spec.ts` l.18 | Only the banner is asserted |
| 33 | Drag team / Assign a team | 46 | ✅ | partly | `map.spec.ts` l.69, 90 | The Assign button and the card after save are untested |
| 34–45 | (moved to PLAT-AC) | — | — | n/a | `req` l.1005–1006 | PLAT-AC-34–38: `map.spec.ts` l.36–111; PLAT-AC-39–42: `okr-views.spec.ts` l.17, 80, 162 (built, I; bodies partly read); PLAT-AC-45: partly (tree-group memory untested) |
| 46 | Cycle settings changes logged | 59 | ✅ | built | `lib/db/cycleActions.ts` l.41–94; `lib/domain/diff.ts` l.18; `cycle-wave-1.spec.ts` l.16 | The test title claims Undo but it re-saves instead |
| 47 | Daily job → Closing, actor system | 59 | ✅ | partly | `lib/db/periods.ts` l.56–64 | The job path is untested (R-46) |
| 48 | Trash purge after 30 days logged | 59 | ✅ | partly | `lib/db/trash.ts` l.14–22 | Lazy purge, no test (R-45) |
| 49 | Session looks back on the period | 59 | ✅ | partly | `lib/domain/periods.ts` l.23–27; `lib/db/session.ts` l.22–35; `periods.test.ts` l.79; `session.spec.ts` l.19 | Scores, decisions and retro not asserted |
| 50 | "Start planning session", no placeholders | 59 | ✅ | partly | `app/[org]/teams/page.tsx` l.56; `cycle-wave-1.spec.ts` l.35 | Only the header is checked for "{" |
| 51 | Coverage strip unlinked count | 59 | ✅ | built | `lib/db/strategy.ts` l.241; `Planning.tsx` l.103; `cycle-wave-1.spec.ts` l.43 | The link goes to Alignment, not a filtered list |
| 52 | Start and close snapshots | 59 | ✅ | partly | `lib/db/snapshots.ts` l.6–17; `periodActions.ts` l.40, 42 | No test; no snapshot on Closing |
| 53 | Cycle Overview: pace, scope change | 60 | ✅ | partly | `CycleOverview.tsx` l.32–103; `cycle-wave-2.spec.ts` l.16 | "Dropped" and "when" not asserted |
| 54 | Planning counts per team | 60 | ✅ | built | `lib/domain/cycleOverview.ts`; `cycle-wave-2.spec.ts` l.39 | — |
| 55 | Close readiness per team | 60 | ✅ | partly | `strategy.ts` l.104; `cycleOverview.test.ts` l.40; `cycle-wave-2.spec.ts` l.51 | Only the retro cell; no top-level-lead case |
| 56 | Carry-over chain | 60 | ✅ | built | `OkrEdit.tsx` l.336; `cycle-wave-2.spec.ts` l.64 | — |
| 57 | Add task: parent, owner, due, Undo; in My work | 61 (61a) | — / ✅ | partly | `lib/db/taskActions.ts` l.19, 40–55; `e2e/initiatives.spec.ts` l.74, 111 | My work is not built (R-43) |
| 58 | Initiative counts from tasks | 61 (61a) | — / ✅ | built | `lib/domain/tasks.ts` l.16–19; `lib/db/initiatives.ts` l.45–46; `initiatives.spec.ts` l.74, 34 | Typed columns remain (R-73) |
| 59 | Show switch on list pages | 61 (61a + 61b) | — / partly | partly | `components/betelos/strategy/Outline.tsx` l.238; `teams/Teams.tsx` l.86; `initiatives.spec.ts` l.133; `teams.spec.ts` l.64, 74 | Only on Execution Table, team OKRs and team Work; the rest is in slice 61b |
| 60 | Blocked → who can unblock, help request | 62 | — | not built | `components/betelos/TaskList.tsx` l.98 (comment) | — |
| 61 | Help request to person or team; accept / decline | 62 | — | not built | `follow_ups` has no person or task target | — |
| 62 | Help wanted with F19 requests; offer help | 63 | — | not built | no Offer help (grep) | — |
| 63 | Join task as collaborator | 62 | — | not built | no collaborator (grep) | — |
| 64 | Discussion on tasks and initiatives | 62 | — | not built | `lib/domain/enums.ts` l.51 (initiative threads exist, no task) | — |
| 65 | Home › Me › My work | 63 | — | not built | `app/[org]/home/page.tsx` | — |
| 66 | Initiative updates | 63 | — | not built | — | — |
| 67 | Follow-ups migrated to tasks | 61 (61b) | — | not built | — | — |
| 68 | Tasks don't move progress; completion beside KR | 61 (61a) | — / ✅ | partly | `lib/db/initiativeActions.ts` l.99, 107; `connectors.ts` l.55–62; `initiatives.spec.ts` l.111 | The "initiatives" exception has no e2e (and see R-01) |
| 69 | All teams list | 65 | — / ✅ | partly | `lib/db/teams.ts` l.57–78; `lib/domain/teams.test.ts`; `e2e/teams.spec.ts` l.24 | Lead, members, on track, checked in and help not asserted |
| 70 | Home › My team opens the team page | 65 | — / ✅ | built | `app/[org]/home/page.tsx` l.47–51; `teams/page.tsx` l.41–43; `teams.spec.ts` l.40; `home.spec.ts` | — |
| 71 | Team Overview | 65 | — / ✅ | partly | `teams/page.tsx` l.46–72; `teams.spec.ts` l.51 | Help wanted = F5 asks; Team check-in not started; KRs not asserted |
| 72 | Team OKRs | 65 | — / ✅ | built | `teams/page.tsx` l.75–86; `teams.spec.ts` l.64 | Other teams' KRs shared with us are not listed |
| 73 | Team Work, incl. contributing "what it delivers" | 65 | — / ✅ | partly | `lib/db/teams.ts` l.92–99; `lib/domain/teams.ts` l.38–52; `teams.spec.ts` l.74 | No `initiative_teams`; "All" untested (R-44) |
| 74 | Add contributing team | 66 | — | not built | grep `initiative_teams`: none | — |
| 75 | Contributing members' rights | 66 | — | not built | general task rules only (`lib/domain/tasks.ts` l.36, 38) | — |
| 76 | Members tab | 65 | — / ✅ | partly | `lib/db/teams.ts` l.105–115; `teams/page.tsx` l.103–105; `teams.spec.ts` l.93 | KR count, open tasks and last check-in not asserted |
| 77 | Cross-team task on both Work tabs and My work | 66 | — | partly | `lib/db/teams.ts` l.93–98 | My work missing; no AC77 test |
| 78 | No task without a parent | 66 | — | partly | Zod in `taskActions.ts` l.19, 44; unit `tasks.test.ts` l.7 | No DB CHECK; no e2e |
| 79 | Help wanted tab, F19 | 65 | — / ✅ | partly | `teams/page.tsx` l.95–101; `components/betelos/home/FollowUps.tsx` l.44–73; `teams.spec.ts` l.102 | F5 asks only; Accept/Decline are not clicked (R-44) |

**Totals (67 OKR-ACs):**

| Status | Count | ACs |
|---|---|---|
| Built | 23 | 02, 09, 10, 11, 12, 15, 16, 17, 20, 22, 24, 25, 26, 27, 28, 31, 46, 51, 54, 56, 58, 70, 72 |
| Partly built | 34 | 01, 03, 04, 05, 06, 07, 08, 13, 14, 18, 19, 21, 23, 29, 30, 32, 33, 47, 48, 49, 50, 52, 53, 55, 57, 59, 68, 69, 71, 73, 76, 77, 78, 79 |
| Not built | 10 | 60, 61, 62, 63, 64, 65, 66, 67, 74, 75 |

Every not-built AC belongs to a slice not marked done. Most partly built ACs have the code; the gap is in the e2e tests. **No `shipped.md` claim lacks code**, but four overclaim or are stale:
- AC57 is claimed without My work (R-43).
- AC73 and AC79 are counted as met by slice 65 (R-44).
- AC48 is described as a job (R-45).
- "Typed count fields are gone" applies only to the form (R-73).

## Suggestions (check 11)

These are not gaps. They are collaboration features a user would expect that the spec does not cover. "Checked" says where absence was confirmed (O).

| # | Suggestion | Why a user expects it | Where it would go | Size | Checked |
|---|---|---|---|---|---|
| S-01 | Help request lifecycle: Open → Accepted → Done; the asker can withdraw or mark solved; thank the helper; reminder after N days, then to the team lead | An ask with no end state rots | F19, AC61/62/79, F12 | M | F19 has accept or decline only (`req` l.270); F5 has Delivered (l.394) |
| S-02 | Who answers an ask sent to a team (lead, rota or any member, first accept wins), and what "Offer help" does | "Ask a team" has no owner | F19, `w-form-help` | S | `req` l.270–271; AC62; `screens.md` l.1121–1140 |
| S-03 | One paragraph on when to use a help request, a dependency or a contributing team | Three overlapping routes and two forms | F19/F20 intro, F5 | S | `req` l.394, 270, 313; `screens.md` l.921, 1121 |
| S-04 | Visibility of tasks and initiatives under a private objective for helpers and contributing teams | AC75 and AC77 put tasks on other teams' pages | F13, F20 | S | `req` l.819, 330 |
| S-05 | The contributing team accepts or declines being added; what happens to its tasks on removal | AC74 adds a team without asking it | F20, AC74 | S | `req` l.1034, 313 |
| S-06 | Contributing teams get status changes and updates, and the initiative in their weekly digest | AC74 notifies once, on add | F20, F12 | S | AC66; F12 l.691–701 |
| S-07 | F19/F20 triggers in the F12 table, incl. task due and overdue reminders, and which can be muted | F12 is the single place for triggers | F12, Inbox › Settings | S | `req` l.691–704 |
| S-08 | Follow a team, and a "Following" list with unfollow | Teams are now first-class | F20, F12 | S | "follow" only at `req` l.291, 695, 700 |
| S-09 | Handoffs when a person leaves or changes team (reassign key results, tasks, open asks, contact roles); out-of-office redirect | Ownership-heavy design leaves orphans | F13 / Settings › Users, F20 Members | M | No deactivate, offboard or out-of-office text; F2 l.180 covers a single object |
| S-10 | @team mention routing (lead, all members or team inbox) | `collaboration.md` l.12 allows @team, but F12 notifies people only | F18, F12 | S | `req` l.699 |
| S-11 | Cross-team collaboration report: asks per team, time to first response, help given and received | Leaders ask which teams are stuck or overloaded | F11, Reports › Teams | M | F11 table `req` l.533–542 |
| S-12 | Accept or decline asks, and complete tasks, from Slack, Teams or email | Asks are time-sensitive | F15, F12 | S (spec) / M (build) | F15 l.847, 858–861 cover check-ins and unfurls only |
| S-13 | Reassign a task with a handoff note; a collaborator can leave a task | The platform promises "owner handoff with a note" | F19, AC57/63 | S | `collaboration.md` l.14; AC63 has join but no leave |
| S-14 | A permission table for tasks and initiatives that maps "collaborator" to the platform roles | F13 covers objectives and key results only | F13, `collaboration.md` | S–M | `collaboration.md` l.18 has no "collaborator" (see R-03, R-34) |
