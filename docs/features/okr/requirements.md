<!-- Generated from the Altely OKR spec document; edit the document, not this file. -->

# OKR feature: requirements

What to build and how to know it works. Screens: [screens.md](screens.md) · data and rules: [design.md](design.md) · build order: [tasks.md](tasks.md). Platform rules (navigation, anatomy, components, visual style, collaboration) are in [`docs/platform`](../../platform/README.md) and are not repeated here.

## Summary

The Altely OKR feature turns the company strategy into team-owned objectives and key results, tracked through a weekly Friday check-in and closed with a graded retrospective every quarter. It is built team-first: teams own most OKRs, company OKRs set direction, and every key result links back to a strategic priority or initiative, so the line from strategy to daily work is never broken.

**Scope of this specification**

- All OKR pages, objects, flows, rules and calculations in the simplified Altely app (`/[org]/s`).
- Links into the rest of Altely: Strategy (foundation, priorities, initiatives), Teams, Work (workspaces, sprints, tasks), Meetings and Insights.
- Out of scope for this document: performance reviews, compensation, and the business-case and portfolio approval flow.

**Design principles**

1. **Few and focused.** At most 3 objectives per team and 2–5 key results per objective. The product warns above these limits; it never blocks.
2. **Outcomes, not tasks.** A key result measures a change in a number from a baseline to a target by a date. Tasks and initiatives sit under it, not in it.
3. **Linked, not cascaded.** Teams link their OKRs to company OKRs or priorities ("supports"). Nothing is copied down the hierarchy.
4. **Weekly rhythm.** One check-in per key result per week: value, confidence and a short note. Progress is the number; confidence is the human judgement.
5. **Status is calculated, owners can override.** Status comes from progress against the expected pace. The owner can override it, and every override needs a reason and is logged.
6. **Full history.** Every change stores who, when, the value before and the value after. Any date range can be replayed.
7. **Transparent by default.** Everyone sees every OKR unless it is marked private.
8. **Learning is part of the cycle.** Each cycle ends with a score, a reflection and a decision for each OKR: carry over, drop or done.
9. **The Altely layout.** A navy icon rail with icons only (no section sidebar), a top bar with the breadcrumb and Ask Altely, uppercase page tabs, a page header and Source Sans 3 (see Visual style). Filters sit on the same line as search. Items open in a side window. Existing components are reused.

**Personas**

| Persona | Main need | Key moments |
| --- | --- | --- |
| CEO / strategy lead | See whether the strategy is on track, and where to step in | Cycle planning, mid-cycle review, close |
| Team lead | Set team OKRs that support the company, and run the weekly rhythm | Planning week, Friday check-in, team review |
| Key-result owner | Update the number and the confidence quickly, and flag blockers | Every Friday |
| Contributor | Know what matters and how their work moves it | Day 1, daily work |
| Board member / investor | A short, trustworthy view of progress and risk | Board meeting, quarter close |
| Admin / OKR champion | Set up cycles, rules and permissions, and coach quality | Before the cycle, planning week |


## Features

Eighteen features make up the OKR module. Each spec gives the purpose, the behaviour, the rules, the edge cases and how a team collaborates on it (status, sharing, working together and team planning); the calculations are in *Data model and rules* and the testable statements in *Acceptance criteria*.

The features follow the app menu: each main section below is a page tab in OKRs (or the place outside OKRs where the feature lives), and each feature sits under the page where it lives. Feature numbers F1–F18 stay the same, so references elsewhere in this document still hold.

Collaboration on every feature follows [the collaboration model](../../platform/collaboration.md).

### Strategy › Company OKRs

The landing page of the OKRs module (P1): the navy overview box, then company objectives as expandable rows. Features: F7.

#### Company OKR views: Rows and Map

The Company OKRs box on the Overview has a **Rows | Map** switch. Rows is today's list of company objectives as expandable rows. **Map** shows the same objectives as a tree, laid out like the plan map: the company on top, the strategic priorities under it, the company objectives under each priority, and the teams that have committed to them at the bottom. It uses the same cycle, search and filters as Rows; the choice is kept per person.

| Level | Card shows |
| --- | --- |
| Company | Name and cycle, colour bar of all key results by confidence, key result progress and net confidence (NCS) with their change since last week, counts of objectives, key results and priorities |
| Strategic priority | Name; groups the objectives that support it |
| Company objective | Title, colour bar of its key results by confidence, progress, and how many of its key results have a team (red when none do) |
| Team | Team name and owner, NCS, the team objective or the company key results it moves, and its key results with progress |
| No team yet | Dashed card under an objective no team supports, with Assign a team |

**Rules**

- A banner counts company key results with no team ("10 of 14 company key results have no team supporting them yet"); Show gaps only hides objectives that are fully covered.
- A team that supports two objectives of the same priority spans both cards; across priorities it shows under each, with a link marker.
- Clicking a card opens its side window (objective P7, key result P8, team P9); dragging a team onto an objective, or Assign a team, opens the link form with the key results to move, and the link shows in the objective's History tab.
- Layers on the map set the levels, card details and lines; Colour switches the bars between confidence and status; Team filters to one team and the objectives it supports.
- Built on the standard map component, MapCanvas (shared rules): pointer and hand tools, zoom and fit, layers, minimap, drag and drop; it follows the full-width layout rule.
- Acceptance criteria: AC31–AC33.

![Strategy › Company OKRs · Map](../../../public/specs/okr/pages/w-strategy-company-map.png)

Layout: [`w-strategy-company-map`](../../../docs/screens/wireframes/w-strategy-company-map.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

#### F7 Progress, status and confidence

##### Purpose and behaviour

**Purpose:** one honest signal per OKR that everyone reads the same way.

- **Progress** (0–100%) comes from the KR value against baseline and target; objective progress is the weighted average of its KRs (formulas in *Data model and rules*).
- **Expected progress** is a straight line from 0% at cycle start to 100% at the due date (setting: back-loaded curve for aspirational OKRs).
- **Calculated status:** On track (progress ≥ expected − 10 points), At risk (between expected − 25 and − 10), Off track (below expected − 25), Not started (no check-in yet), Done (target met), Closed (graded).
- **Owner override:** the owner can set another status with a reason; the override shows a small marker and expires at the next check-in unless renewed.
- **Confidence** is never averaged into progress. It is shown beside it, and a drop of 3 or more points in one week raises a "Confidence drop" flag for the team lead.
- Status rolls up to objectives as the worst status of committed KRs, unless the owner overrides.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for progress, status and confidence |
| --- | --- |
| Collaborate | Every override shows its reason with a thread; anyone in the team can challenge an override, which asks the owner to confirm or change it |
| Status | The same status words and icons on every page, link preview, digest and export |
| Share | Link previews in Slack, Teams and email carry the live status chip and progress |
| Work together | On shared KRs the confidence of each contributor is shown as a spread (lowest–highest), not hidden in one average |
| Team planning | The team agrees a definition of done for each KR in the session; it is shown next to the status so everyone judges progress the same way |

##### Where it lives, screens and flows

- **Navigation:** every OKR row and side window; overview box on P1
- **Screens:** Status override, Confidence history and spread, List as a board
- **Flows:** UF4
- **Acceptance criteria:** AC7, AC8, AC9, AC31–AC33


### Execution

The outliner of all OKRs (P2), the objective and key result side windows (P7, P8) and their forms. Features: F2, F3, F4, F8.

#### List views

The List page's view switch sits at the right end of the page toolbar: **Table, Cards, Kanban, Timeline and Columns**. Every view shows the same OKRs with the same search and filters (Team, Owner, Status); group by, sort and fields are set in Display. Each person's last view is kept, and a shared link opens in the view it was shared from. The Columns view follows the strategy planner's "Choose the first column" board.

| View | Shows | Grouping control | Best for |
| --- | --- | --- | --- |
| List | Outliner of objectives with their key results (P2) | Group: Team, Owner, Status or none | Scanning and bulk edit |
| Cards | One card per objective: team, title, status, progress, owner, key results and confidence | Sort: Status, Progress, Due or Owner | Showing a team's set at a glance |
| Kanban | Objective cards in columns | Columns: Status, Team or Owner | Weekly meetings; spotting what is off track |
| Timeline | A bar per objective across the cycle's weeks, with progress fill, key result due dates and a today line | Group: Team or Owner | Timing, overlaps and late starts |
| Columns | Drill-down columns: choose the first column, then each next column lists the children of the item selected to its left (objectives → key results → initiatives) | Start with: Team, Objective, Owner or Strategic priority | Planning and following one line from team to work |

**Rules**

- Kanban by status: dropping a card in another column opens the status override with a required reason (F7); cancelling changes nothing. Kanban by team or owner: dropping moves the objective after a confirm.
- Timeline: dragging a bar's ends changes the objective's start or due date; dates outside the cycle show an arrow at the edge.
- Columns: the "+" row at the bottom of a column adds an item under the item selected to its left; ⌥ L links the selected item to another team's objective (F5).
- Cards, Kanban and Timeline open the objective side window (P7) on click, like a list row.
- Every view uses the list's empty, loading and error states (shared rules).
- Acceptance criteria: AC26–AC30.

![Execution · Cards view](../../../public/specs/okr/pages/w-exec-cards.png)

Layout: [`w-exec-cards`](../../../docs/screens/wireframes/w-exec-cards.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

![Execution · Kanban view](../../../public/specs/okr/pages/w-exec-kanban.png)

Layout: [`w-exec-kanban`](../../../docs/screens/wireframes/w-exec-kanban.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

![Execution · Timeline view](../../../public/specs/okr/pages/w-exec-timeline.png)

Layout: [`w-exec-timeline`](../../../docs/screens/wireframes/w-exec-timeline.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

![Execution · Columns view](../../../public/specs/okr/pages/w-execution-columns.png)

Layout: [`w-execution-columns`](../../../docs/screens/wireframes/w-execution-columns.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

#### F2 Objectives

##### Purpose and behaviour

**Purpose:** a qualitative, motivating statement of what to achieve this cycle.

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| Title | Text, 10–120 characters | Yes | Quality checker runs on save |
| Level | Company / department / team / individual | Yes | Individual OKRs are off by default (setting) |
| Owner | One person | Yes | Must be a member of the owning unit |
| Owning unit | Company, department or team | Yes | Set by level |
| Contributors | People and teams | No | Contributors can check in on key results they are assigned |
| Type | Committed / Aspirational | Yes, default Committed | Committed is expected at 1.0; aspirational at about 0.7 |
| Supports | Company OKR, strategic priority or must-win battle | Yes for team and department OKRs | At least one link; several allowed |
| Cycle | Cycle | Yes | Annual or quarterly |
| Visibility | Public / unit only / private | Yes, default Public | Private needs a reason; admins always see |
| Tags | Labels | No | Free tags, admin can lock the tag list |
| Description | Rich text | No | Why it matters, what success looks like |

- Soft limits: 3 objectives per unit per cycle (warning at 4, admin setting for the hard cap).
- Delete: allowed for everyone with edit rights; an objective with check-ins is moved to trash for 30 days and logged.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for objectives |
| --- | --- |
| Collaborate | Threads on the title, description and each key result; suggested edits from team members, accepted or declined by the owner |
| Status | Approval state (Draft, In review, Approved, Published) and progress status side by side; last update by whom and when |
| Share | Link with a preview card (title, owner, progress, status); share to a channel; add to a meeting agenda; private objectives only with named people |
| Work together | One owner, up to 2 co-owners, contributors; live presence and co-editing of the description; owner handoff with a note that stays in history |
| Team planning | Candidate objectives are proposed by anyone in the session, grouped, and dot-voted (3 votes each); the top 3 become drafts |

##### Where it lives, screens and flows

- **Navigation:** Strategy › Company OKRs (P1), Execution (P2), objective side window (P7), Team › OKRs (P9)
- **Screens:** P1 Overview, P2 List, P7 Objective side window, New objective form, List views (Cards, Kanban, Timeline, Columns)
- **Flows:** UF2, UF3, UF10
- **Acceptance criteria:** AC2, AC16, AC21, AC26–AC30

#### F3 Key results

##### Purpose and behaviour

**Purpose:** the measurable outcomes that prove the objective is met.

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| Title | Text | Yes | Must describe an outcome; the checker flags task verbs ("launch", "build", "hold") |
| Metric type | Number / percentage / currency / milestone (done or not) | Yes | Milestone KRs are allowed but limited to 1 per objective (warning) |
| Direction | Increase / decrease / stay above / stay below / within range | Yes | Sets the progress formula |
| Baseline (start value) | Number | Yes | Locked after the first check-in; changes are logged |
| Target | Number | Yes | Changes after Active need a reason and are logged |
| Unit | Text or currency code | Yes for number/currency |  |
| Owner | One person | Yes |  |
| Due date | Date | Default cycle end |  |
| Weight | 1–3 | Default 1 | Used in objective progress |
| Progress source | Manual / child key results / initiatives / data connector | Default Manual | Only one source per KR |
| Linked initiative or priority | Link | **Yes** | A key result must always be tied to a priority or an initiative |
| Check-in cadence | Weekly / bi-weekly / monthly | Default weekly | Due day = organisation check-in day (Friday) |

- Soft limit: 2–5 key results per objective.
- A KR can be **shared**: one owner team, other teams listed as contributors with the share they deliver.
- Edge cases: a target that is already met at creation is flagged; a decrease KR with baseline below target is refused with a hint.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for key results |
| --- | --- |
| Collaborate | A thread per key result and per check-in; "Ask the owner" posts a question that the owner must answer or resolve |
| Status | Calculated status, confidence and the stale flag; who checked in last and when |
| Share | Share the KR card or its progress chart as a link or image; embed the live card in a meeting agenda |
| Work together | Shared key results: each contributor team checks in its own share and the owner sees the roll-up; contributors see the same chart and thread |
| Team planning | The team sets baselines together from the attached data, then runs a confidence poll on the proposed target (everyone votes 1–10); a spread wider than 4 points prompts a discussion before commit |

##### Where it lives, screens and flows

- **Navigation:** key result side window (P8), opened from any list; check-ins (P4); Home (P10)
- **Screens:** P8 Key result side window, New key result form
- **Flows:** UF2, UF4
- **Acceptance criteria:** AC3, AC4, AC22

#### F4 Initiatives and linked work

##### Purpose and behaviour

**Purpose:** connect outcomes to the effort that should move them.

- Initiatives are the existing Altely Strategy object; a key result links to one or more initiatives, and an initiative can serve several key results.
- From a key result, "Add work" offers: link an existing initiative, create a new initiative, add tasks (F19); workspaces and sprints come later.
- Linked work shows open/done counts, effort (planned vs spent hours where timesheets exist) and the next milestone.
- **Effort vs progress signal:** when more than 50% of the linked work is done but the key result is below 25% progress, the KR shows "Work done, outcome not moving".
- Initiatives keep their own status; they never set the KR progress unless the KR progress source is "initiatives" (then progress = weighted share of initiative milestones done).

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for initiatives and linked work |
| --- | --- |
| Collaborate | The initiative thread is shown in both the initiative and the KR side window, so delivery and outcome talk happen in one place |
| Status | Initiative status, task counts and the "work done, outcome not moving" signal; blocked tasks surface on the KR |
| Share | Share the initiative brief; workspaces and sprints link back to the KR they serve |
| Work together | Initiative owner plus task assignees; a workload view shows each person's linked work across KRs so nobody is overloaded |
| Team planning | For each draft KR the team adds the initiatives that should move it, then checks planned hours against team capacity before submitting |

##### Where it lives, screens and flows

- **Navigation:** key result side window › Work tab; Strategy › Initiatives; Work module
- **Screens:** New key result form (linked initiative), Capacity vs planned work
- **Flows:** UF2, UF11

#### F19 Tasks and collaboration

##### Purpose and behaviour

**Purpose:** one chain from outcome to work, Objective → Key result → Initiative → Task, built around the team: asking for help, sharing work, comments and doing work together. Decided 11 Dec 2026 (assessment: Altely: OKRs, initiatives and tasks).

- **Task:** a light object with title, owner, collaborators, due date and status (To do, Doing, Blocked, Done). It has exactly one parent: an initiative, or a key result for small actions.
- **One view:** every list page has the Show switch (Objectives, Key results, Initiatives, Tasks), so Execution can show the whole chain as one tree. Each page keeps its own default; Execution's stays objectives and key results. Kanban can show tasks by status.
- **Initiatives count real work:** open, done and blocked counts are calculated from tasks. The "Work done, outcome not moving" signal (F4) uses these counts. An initiative with no tasks shows "No tasks yet".
- **Outcome stays separate from output:** tasks never move key result progress unless the key result's progress source is "initiatives". Task completion shows beside the key result.
- **Ask for help:** from a task, initiative or key result, a person asks a person or a team for help. The helper accepts and joins the task, or declines with a reason. Marking a task Blocked asks "Who can unblock this?" and creates the help request in the same step.
- **Help wanted:** Home › My team lists the team's open help requests and those sent to the team. Anyone in the organisation can offer to help.
- **Work together:** anyone with access can join a task as a collaborator. Owner and collaborators see it in My work and are told about its comments and status changes.
- **Comments:** every task and initiative has a discussion thread (F18): mentions, replies, reactions, resolve, kudos when done.
- **Working out loud:** an initiative owner posts a short update (what moved, what's next, help needed). It shows on the initiative, in the team feed and in the weekly digest.
- **My work:** Home › Me lists my check-ins due and my tasks due this week, owned or collaborating, overdue first. Each can be completed in place.
- **Follow-up:** existing key result actions become tasks on the same key result. Asks keep their accept and decline flow and can now also target a task or a person.

##### Data

- `tasks`: parent (initiative or key result, exactly one), title, owner, collaborators, due date, status, blocked reason, order. Every write goes through the event log with Undo.
- Help requests reuse asks (`follow_ups` kind `ask`), extended to point at a task, an initiative or a key result, and to a person or a team.
- Initiative updates: author, text, help needed, time.
- The typed counts on `initiatives` (`tasksOpen`, `tasksDone`, `tasksBlocked`) are replaced by calculated values.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for tasks |
| --- | --- |
| Collaborate | Discussion on every task and initiative; ask for help to a person or a team; join a task |
| Status | To do, Doing, Blocked, Done; blocked tasks show on the key result and in the team check-in |
| Share | Share an initiative or task with another team or person (F13); follow it for updates |
| Work together | Owner plus collaborators; Help wanted on the team page; My work on Home › Me |
| Team planning | In the planning session, each draft key result gets its initiatives and first tasks |

##### Where it lives, screens and flows

- **Navigation:** the Show switch on every list page; initiative side window › Tasks tab; key result side window › Work tab; Home › Me › My work; Home › My team › Help wanted; Follow-up.
- **Screens:** Execution · Show all levels (w-exec-tasks), Initiative side window · Tasks tab (w-side-initiative-tasks), Form: Ask for help (w-form-help), Home › My team · Work and Help wanted (w-home-team-work), Home › Me · My work (w-home-me-work). All built from the shared components.
- **Acceptance criteria:** AC57–AC68

##### Not now

Sprints, story points, timesheets, custom statuses, task dependencies, sub-tasks, recurring tasks, real-time co-editing, team chat rooms, a skills directory, and Jira, Linear or Asana sync.

#### F20 Teams

##### Purpose and behaviour

**Purpose:** a place for each team: its OKRs, its work, the help it gives and gets, and its people, built for collaboration between teams. Decided 12 Dec 2026 after a board review.

- **Teams in the rail:** All teams lists every team; each team has a page with the tabs Overview, OKRs, Work, Help wanted and Members. Home › My team opens your own team's page; Settings › Organization › Teams stays for admin work.
- **Team OKRs:** as today. Every objective belongs to one team; shared key results (F3) cover outcomes several teams own together and name the other teams.
- **Team initiatives:** one owning team stays accountable (status, check-ins, close, delete). Contributing teams are added with a contact and what they deliver; the initiative then shows on their Work tab, and their members can add, take and complete its tasks and comment.
- **Tasks:** always tied to an initiative or a key result (F19); there are no team tasks without an outcome. A task shows on the owning team's page and on the page of the team of the person doing it, and in that person's My work.
- **Collaboration on the team page:** help wanted from and to the team (F19 asks and help requests), who is on what including helpers from other teams, initiative updates, and the team check-in.
- **Reuse:** Overview reuses Home › My team; OKRs and Work are the shared list with the Show switch, scoped to the team; Help wanted reuses the F19 list; nothing is rebuilt.

##### Data

- `initiative_teams`: initiative, team (unit), contact person, what they deliver. The owning team stays `initiatives.unit_id`.
- A task's doing team comes from its owner's team memberships (`members`); no new task field.
- Writes go through the event log with Undo.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for teams |
| --- | --- |
| Collaborate | Contributing teams on initiatives; asks and help requests between teams; helpers shown on the team page |
| Status | Owned by the owning team; contributing teams see it and its open tasks |
| Share | Team pages are visible to everyone in the organisation who can see the team's OKRs (F13 rules apply) |
| Work together | Contributing teams' members take tasks; tasks show for the owning team and the doer's team |
| Team planning | The planning session and team check-in start from the team page |

##### Where it lives, screens and flows

- **Navigation:** Teams in the rail (All teams; team page: Overview, OKRs, Work, Help wanted, Members); Home › My team opens your team's page; initiative side window Overview shows contributing teams.
- **Screens:** Teams › All teams (w-teams-all), Team page · Overview (w-team-overview), Team page · Work (w-team-work), Team page · Members (w-team-members), Initiative side window · Overview with contributing teams (w-side-initiative-teams). Other wireframes show the rail without Teams until they are redrawn.
- **Acceptance criteria:** AC69–AC79

##### Not now

Team charter and working agreements, meeting rhythm, team chat, capacity planning, several owning teams on one initiative.

#### F8 Quality checker and AI assistance

##### Purpose and behaviour

**Purpose:** help people write good OKRs and save time on reporting, without writing the OKRs for them.

- **Rule-based checks (wave 1),** shown as hints while typing and as a score A–D on the draft:
  - objective title over 120 characters or under 10;
  - key result without a number, baseline or target;
  - task verbs in a key result (launch, build, hold, create, implement);
  - more than 5 KRs or more than 3 objectives;
  - no supports link;
  - target equal to baseline;
  - all KRs milestone type.
- **AI drafts (wave 2):** from a strategic priority or a free-text goal, Ask Altely suggests an objective and 3–4 key results with baselines left blank for the user. Nothing is saved until the user accepts.
- **AI summaries (wave 2):** weekly team digest and the review draft: what moved, what is at risk and why (from check-in notes), decisions needed. Every sentence links to the check-ins it came from.
- **AI never** changes values, statuses or targets on its own.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for quality checks and AI |
| --- | --- |
| Collaborate | Quality hints are visible to reviewers, who can add their own hint as a comment on the field |
| Status | Quality score A–D on every draft set; AI-drafted text is marked until a person edits or accepts it |
| Share | AI summaries can be shared only after a person has reviewed them; the shared version names the reviewer |
| Work together | In a session, Ask Altely suggestions appear for everyone at once, and the team keeps or drops each one |
| Team planning | A set check for the whole team: coverage of priorities, balance of leading and lagging KRs, number of milestone KRs, owner workload |

##### Where it lives, screens and flows

- **Navigation:** objective and key result forms; planning session (P14); reviews (P5)
- **Screens:** New objective form (quality score), Write key results in the session
- **Flows:** UF2, UF11
- **Acceptance criteria:** AC11


### Strategy › Alignment

The tree, chart and matrix from strategic priorities to team objectives (P3). Features: F5.

#### F5 Alignment and dependencies

##### Purpose and behaviour

**Purpose:** show how every OKR supports the strategy, and make cross-team needs explicit.

- **Supports link:** team and department objectives link to a company objective, a strategic priority or a must-win battle. Links are many-to-many.
- **Alignment views:** Tree (left to right from the strategy), Chart (org chart with OKR counts and status), Matrix (teams × priorities, cells show linked OKRs), Cascade (top-down list).
- **Coverage check:** each priority shows how many OKRs support it; a priority with none shows "No OKRs support this" on P3 and in planning.
- **Orphans:** an OKR with no supports link is listed under "Not linked" and blocks approval of a team's OKR set (setting, on by default).
- **Dependencies:** a key result can request help from another team. The request has a description, a due date and a requested owner. States: Requested → Accepted / Declined (reason required) → Delivered. Accepted requests appear in the other team's OKRs tab and in both teams' check-ins.
- A declined dependency sets the requesting KR's risk flag and is surfaced in the next review.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for alignment and dependencies |
| --- | --- |
| Collaborate | Each dependency has its own thread for negotiating scope and date between the two teams |
| Status | Requested / Accepted / Declined / Delivered; coverage colours per priority on the alignment views |
| Share | Share a filtered alignment view (for example one priority) by link; export it as an image for the board |
| Work together | Joint key results between teams; a named owner on each side of every dependency |
| Team planning | A dependency board during planning week where teams post requests and accept or decline them before the cycle starts |

##### Where it lives, screens and flows

- **Navigation:** Strategy › Alignment (P3) with Tree, Chart and Matrix views; planning board (P11)
- **Screens:** P3 Alignment tree, Alignment › Chart, Coverage matrix, Help request between teams
- **Flows:** UF6
- **Acceptance criteria:** AC10


### Home › Me (check-ins)

The weekly check-in form for every due key result (P4). Features: F6.

#### F6 Weekly check-ins

##### Purpose and behaviour

**Purpose:** keep the feedback loop short, so goals keep working.

- Check-in day is set per organisation (default Friday). Key results due show on Home, on P4 and in the Friday reminder.
- A check-in captures: **current value** (or done/not done), **confidence** (1–10, shown as High 8–10, Medium 5–7, Low 1–4), **note** (what moved, what is next, optional blocker) and an optional status override with reason.
- Fast entry: P4 lists all my due key results in one form; Tab moves between fields; "Submit all" saves them in one action. Target: a five-KR check-in in under 2 minutes.
- Each check-in shows the previous value, the change and the expected value today, so the owner sees the gap while typing.
- "No change" check-in: one click, keeps the value, asks for confidence.
- Skipped check-in: allowed with a reason (holiday, data not ready). Missed check-ins are counted in the check-in rate.
- Back-dated check-ins: allowed up to 14 days with the effective date; stored with both the effective date and the entry time.
- Contributors on a shared KR can check in; the owner sees who entered each value.
- Slack and Teams: a Friday message with the due KRs and inline fields (wave 2).

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for check-ins |
| --- | --- |
| Collaborate | Replies and reactions on each check-in; the team lead can ask a follow-up question that stays attached to that week |
| Status | Per key result: due, done, skipped; team completion ("6 of 8") on the team page and Home |
| Share | An auto-composed weekly team update (what moved, risks, blockers) that the lead edits and posts to the team channel |
| Work together | Team check-in mode for the weekly meeting: the team walks through the KRs on one screen, each owner updates live, and presence shows who is in |
| Team planning | Each check-in can add "next steps" that become tasks on the linked initiative, so the weekly check-in also plans the next week |

##### Where it lives, screens and flows

- **Navigation:** Home › Me (check-ins) (P4); Home (P10); Team › Rhythm › weekly check-in mode
- **Screens:** P4 Friday check-in, Team check-in mode, Check-in rate by team and week
- **Flows:** UF4
- **Acceptance criteria:** AC5, AC6, AC18


### Execution › Cycle › Planning

The planning board (P11) and the team planning session (P14). Features: F9.

#### F9 Planning and approval

##### Purpose and behaviour

**Purpose:** a short, structured planning week that ends with a published, linked set of OKRs.

- Planning board (P11) shows every unit as a column with its OKR set and a state: **Draft → In review → Approved → Published**.
- Company OKRs are approved by the CEO (or the strategy lead role); team OKRs by the department lead or the CEO (setting).
- Review comments sit on the objective or key result; the reviewer can approve, request changes or approve with comments.
- Checks before a set can be sent to review: every objective has a supports link, every KR has baseline, target and a linked initiative or priority, and limits are respected (warnings are allowed through with a note).
- Dependencies raised in planning must be accepted or declined before the cycle starts; open requests are listed on the board.
- "Publish cycle" moves the cycle to Active and notifies everyone. OKRs approved later are published one by one.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for planning and approval |
| --- | --- |
| Collaborate | Review comments on each objective and KR; "Request changes" opens a thread that must be resolved before re-submitting |
| Status | Per team set: Draft, Peer feedback, In review, Approved, Published; the assigned reviewer and due date are shown |
| Share | "Ask for feedback" shares a draft set with peers or another team (comment only) before formal review |
| Work together | Co-drafting with presence; several reviewers can be assigned, with the rule "all must approve" or "any one approves" |
| Team planning | The team planning session (UF11, P14) is where the set is drafted; its output lands on the planning board as one set ready for peer feedback |

##### Where it lives, screens and flows

- **Navigation:** Execution › Cycle › Planning board (P11); Team › Start planning session (P14)
- **Screens:** P11 Cycle planning board, P14 Team planning session, Write key results in the session, Capacity vs planned work
- **Flows:** UF3, UF11
- **Acceptance criteria:** AC23, AC25, AC49–AC51, AC54


### Execution › Cycle › Close

Mid-cycle review and close (P5). Features: F10.

#### F10 Reviews: mid-cycle, close and retrospective

##### Purpose and behaviour

**Purpose:** adapt in the middle, learn at the end.

- **Mid-cycle review** (default week 6 of 13): auto-drafted page with progress vs expected for each OKR, confidence trend, at-risk list, declined dependencies and stale KRs (no check-in in 14 days).
- **Change requests** during Active: change target, change due date, drop KR, add KR, change owner. Each needs a reason; committed OKR changes need approval from the approver role. Approved changes are logged and shown as markers on the progress chart.
- **Close:** each KR gets a final value and a score 0.0–1.0 (calculated, owner can adjust with a reason). Objective score = weighted average.
- **Retrospective per OKR:** what worked, what did not, what we learned (short text each) and a decision: Done · Carry over · Drop.
- **Team retrospective:** three questions plus the team's average confidence accuracy (how well confidence predicted the final score).
- Published review becomes a read-only page under Reviews and can be added to a Meetings agenda or the board pack.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for reviews |
| --- | --- |
| Collaborate | The review draft is a pre-read; participants comment on items before the meeting; decisions and actions are recorded on each item |
| Status | Review: Draft, Scheduled, Held, Published; each decision: Open or Done, with an owner and due date |
| Share | Publish to the team feed and to board viewers; export as PDF; link from the meeting notes |
| Work together | Live review mode: shared screen with presence, an agenda timer per item, and a scribe role that captures decisions |
| Team planning | Retro learnings and carry-overs from the close review appear as the first step of the next team planning session |

##### Where it lives, screens and flows

- **Navigation:** Execution › Cycle › Close (P5); added to Meetings agendas and the board pack
- **Screens:** P5 Mid-cycle review, P5 Close, Target change request, Confidence accuracy
- **Flows:** UF5, UF7, UF8
- **Acceptance criteria:** AC12, AC13, AC55, AC56


### Reports

Cycle overview, trends and compare (P6). Features: F11.

#### F11 Dashboards and reports

##### Purpose and behaviour

**Purpose:** answer the leadership questions without a spreadsheet.

| Report | Answers | Default view |
| --- | --- | --- |
| Cycle overview | Are we on track overall? | Progress vs expected, status split, top risks |
| By priority | Is each strategic priority being moved? | Priorities with linked OKRs and their progress |
| By team | Which teams need help? | Team rows with progress, status, check-in rate |
| Trend | Is progress accelerating or stalling? | Weekly progress line per objective |
| What changed | What moved between two dates, and who moved it? | Change list with before/after values |
| Check-in discipline | Is the rhythm alive? | Check-in rate per team and week |
| Confidence accuracy | Are our forecasts honest? | Final score vs confidence at mid-cycle |
| Cycle comparison | Are we getting better at OKRs? | Score, completion and check-in rate per cycle |

- Every report filters by cycle, unit, owner, priority, status and type on the line with search.
- Exports: PDF (board pack layout), CSV and a share link with the viewer's permissions.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for dashboards and reports |
| --- | --- |
| Collaborate | Comment on a chart point or a row; annotate a date with an event ("price change") that shows on every chart for that scope |
| Status | Every report shows its as-of time and the scope it covers |
| Share | Saved views shared with a team; scheduled email of a report; share link with the viewer's permissions; board pack PDF |
| Work together | Team dashboards that everyone in the team sees and can pin views to |
| Team planning | A planning report per team: last cycle's scores, capacity vs planned work, and coverage of priorities |

##### Where it lives, screens and flows

- **Navigation:** Reports (P6) with a report picker; overview boxes on P1 and P9
- **Screens:** P6 Reports, Progress trend, Cycle comparison, What changed between two dates
- **Flows:** UF9
- **Acceptance criteria:** AC24


### Execution › Cycle › Library

OKR templates by function and priority type (P12). Features: F17.

#### F17 OKR library and templates

##### Purpose and behaviour

- Templates by function (sales, product, engineering, customer success, people, finance, operations) and by priority type (grow revenue, enter a market, improve retention, ISO certification).
- Each template holds an objective, 3–4 key results with suggested metrics (baselines blank) and suggested initiatives.
- Company templates: anyone can draft, admins publish, in the central Templates library.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for the OKR library |
| --- | --- |
| Collaborate | Comments on templates and suggested improvements, which the template owner accepts |
| Status | Draft, Published, Retired; times used and average final score of OKRs started from it |
| Share | Share a team template with other teams or publish it to the company library |
| Work together | Co-authors on a template; the admin publishes |
| Team planning | Start a planning session from a template pack (for example "New market entry"), which pre-fills candidate objectives |

##### Where it lives, screens and flows

- **Navigation:** OKRs › OKR library (P12); “Start from template” in forms and the planning session
- **Screens:** P12 OKR library
- **Flows:** UF2, UF11


### Home › My team

The OKRs tab on a team page (P9). Features: F16.

#### F16 Health metrics

##### Purpose and behaviour

**Purpose:** keep watching what must not break while the OKRs push for change (the OKR vs KPI separation).

- A unit can track up to 8 health metrics with a green/amber/red threshold (for example churn below 2%, uptime above 99.9%).
- Health metrics are checked in on the same Friday form but are not OKRs and have no score.
- A health metric in red for 2 weeks suggests creating a key result for it next cycle.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for health metrics |
| --- | --- |
| Collaborate | Comment on a breach and agree an action in the thread |
| Status | Green, amber, red with a 4-week trend arrow |
| Share | Health panel on the team page and in the weekly digest; shareable by link |
| Work together | A named owner per metric, who checks it in each Friday |
| Team planning | The session reviews health metrics; any red for 2+ weeks is suggested as a key result candidate |

##### Where it lives, screens and flows

- **Navigation:** Team › OKRs (P9); Friday check-in form (P4)
- **Screens:** Health metrics panel, P9 Team › OKRs tab
- **Flows:** UF4, UF11


### Side window tabs

The History and Discussion tabs on every objective and key result. Features: F14, F18.

#### F14 History and audit

##### Purpose and behaviour

**Purpose:** answer "what changed, when, and who changed it" for any date range.

- Every create, edit, delete, check-in, status override, link change and approval writes an event: actor, time, object, field, value before, value after, source (web, Slack, API, AI-accepted) and reason where required.
- History tab on each objective and KR: a timeline with filters by event type.
- Progress charts show markers for target changes, owner changes and overrides.
- "Compare two dates" (P6, and the History tab): values, statuses and the OKR set on date A vs date B, with the change list between them.
- Events are append-only. Deletions are soft for 30 days, then the object is removed but its events are kept, pseudonymised if the user is deleted.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for history and audit |
| --- | --- |
| Collaborate | Comment on any history event ("why did this target change?"); the owner's answer stays with the event |
| Status | Change markers on charts and a change count per OKR in the cycle |
| Share | A compare view keeps both dates in its link, so the exact comparison can be shared |
| Work together | See every contributor's changes in one timeline; restore an earlier version of a text field |
| Team planning | A one-page summary of last cycle's history (target changes, overrides, missed check-ins) opens the team planning session |

##### Where it lives, screens and flows

- **Navigation:** History tab in each side window; Reports › Compare (P6)
- **Screens:** History tab, What changed between two dates
- **Flows:** UF5
- **Acceptance criteria:** AC14

#### F18 Discussion and recognition

##### Purpose and behaviour

- Comment threads on objectives, KRs and single check-ins; mentions notify; resolved threads collapse.
- Reactions on check-ins (a small set) to make progress visible without a meeting.
- "Kudos" on a done KR posts to the team feed and the weekly digest.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for discussion and recognition |
| --- | --- |
| Collaborate | This is the shared thread component every feature uses: mentions, replies, reactions, resolve |
| Status | Threads open or resolved; a count of unanswered questions per team on the team page |
| Share | Kudos post to the team feed and, if set, the team channel |
| Work together | A team feed that collects check-ins, status changes, decisions and kudos in one stream |
| Team planning | Highlights from the feed (kudos, resolved blockers) are collected into the retro step of the next session |

##### Where it lives, screens and flows

- **Navigation:** Discussion tab in each side window; Team › OKRs feed (P9); inbox
- **Screens:** Discussion and suggested edit, P7 Objective side window, P9 Team › OKRs tab
- **Acceptance criteria:** AC21


### Inbox

Notifications in the top bar, with email, Slack and Teams digests. Features: F12.

#### F12 Notifications and digests

##### Triggers and channels

| Trigger | Who | Channel | Default |
| --- | --- | --- | --- |
| Check-in due (Friday 09:00 local) | KR owners | In-app, email; Slack/Teams in wave 2 | On |
| Check-in still missing (Monday 09:00) | KR owner; team lead after 2 misses | In-app, email | On |
| Status turned At risk or Off track | Objective owner, team lead, followers | In-app | On |
| Confidence drop of 3+ points | Team lead | In-app | On |
| Dependency requested / declined | Receiving team lead / requester | In-app, email | On |
| Review requested or approved | Approver / owner | In-app, email | On |
| Comment or mention | Mentioned person, owner | In-app, email | On |
| Weekly digest (Monday) | Everyone, scoped to my teams and follows | Email | On |
| Leadership digest (Monday) | CEO, leaders | Email | On |

- Each person can mute any trigger except dependency requests addressed to them.
- Quiet hours follow the user's time zone; reminders never go out at weekends.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for notifications |
| --- | --- |
| Collaborate | Mentions, replies in threads I take part in, and answers to my questions |
| Status | An inbox with read and unread, grouped by object; the digest lists what is still waiting on me |
| Share | Team channel routing: a team can send its OKR events to its own Slack or Teams channel |
| Work together | Contributors on shared KRs and both sides of a dependency are notified of changes; owner handoffs notify the new owner |
| Team planning | Planning-week reminders per checklist step, sent to the person who owns that step |

##### Where it lives, screens and flows

- **Navigation:** inbox in the top bar; Settings › Notifications; email, Slack and Teams
- **Screens:** Inbox and Monday digest
- **Flows:** UF4
- **Acceptance criteria:** AC18


### Settings › OKRs

Cycles, rules, scoring, check-ins and permissions (P13), plus Settings › Integrations. Features: F1, F13, F15.

#### F1 Cycles

##### Purpose and behaviour

**Purpose:** a shared time box for setting, tracking and closing OKRs.

- Default: quarterly cycles inside a yearly cycle. Admins can add custom lengths (4–26 weeks) and a separate annual cycle for company objectives.
- States: **Planning** (drafts allowed, not visible in reports) → **Active** (check-ins open) → **Closing** (grading open, check-ins locked after the close date + 7 days) → **Closed** (read-only except late grading, see AC13; stays in history).
- Planning opens 3 weeks before the start date by default; the admin sets the dates.
- An objective can span cycles (annual) while its key results belong to a quarter.
- Carry over at close copies an OKR into the next cycle with a link to its origin; the history of the original is kept.
- Edge cases: a team created mid-cycle can add OKRs in an Active cycle (flagged "added late"); a cycle cannot be deleted once it has check-ins, only archived.

##### Cycle history, snapshots and overview (v18)

From the cycle evaluation of 11 December 2026.

- **History:** every change to the cycle's settings (check-in day, time zone, wording, thresholds, limits, rules) and every automatic step (moving a period to Closing, purging the trash) is logged with who or what did it, when, and the value before and after. Settings › OKRs › Cycle shows this History.
- **Snapshots:** when a period becomes current, and when it closes, Altely stores a snapshot of its objectives and key results (owner, target, start value, weight, approval). Scope change since start (added, dropped, re-targeted) is measured against the start snapshot.
- **Overview:** Execution › Cycle gets an Overview section first in its section switch (Overview · Planning · Session · Close · Library · Trash): the stage and days left, share on pace and scope change since start in the summary strip, a timeline from planning to close with today, a scope chart, and a readiness table per team for the current stage.
- **Planning** lists every team in scope, including teams with no drafts, and shows the planning deadline in the kicker. The coverage strip says how many planned objectives are not linked to a priority.
- **Session** looks back at the current period while the next one is being planned (the last closed period only when there is no current one).
- **Close** shows readiness for every team to admins and leads of top-level units. Starting the next period with objectives ungraded warns and lists them; the admin may proceed, and those teams can still grade in the closed period. Objectives carried over two or more times show the chain.
- Built in two waves: wave 1 (history, snapshots, Session look-back, fixes; AC46–AC52) and wave 2 (Overview, planning and close readiness, carry-over chain; AC53–AC56). Both are built and merged; see Built (v19) below.

##### Built (v19)

Built and merged on 11 December 2026: wave 1 in [PR #93](https://github.com/torlambrechts-sketch/altely.com/pull/93), wave 2 in [PR #94](https://github.com/torlambrechts-sketch/altely.com/pull/94). The screenshots are of the Northwind demo at 1440 × 1000.

- **Overview (AC53):** Execution › Cycle opens on Overview. The summary strip shows the stage, time left, the share of key results on pace and scope change since start (added, dropped, re-targeted). Each scope figure opens the Scope change list filtered to it, with who and when. Below: a timeline of the period (start, mid-cycle review, end and next period's start, grading closes, today) and a Teams table (key results, on pace, checked in this week, next period's plan).
- **Planning (AC54):** the board keeps one column per team that has drafts, each with its draft, in review and approved counts. A Teams table under it lists every team in scope, also those not started, with the same counts and the session date. The header shows "Planning closes in N days". Decided while building: 13 board columns were unreadable at 1440 px, so the full list is a table.
- **Session (AC49):** looks back on the period being finished.
- **Coverage (AC51):** the strip says how many planned objectives are not linked to a priority, with "Link them".
- **Close (AC55):** admins and leads of top-level units see Close readiness per team: objectives graded, decisions made, retrospective written, ready or not.
- **Starting the next period (AC13):** the confirm lists the teams not done grading and offers "Start … anyway"; those teams can still grade in the closed period.
- **Carry-over chain (AC56):** shown in the objective's side window; Reports › Cycles counts objectives carried two or more times.
- **History (AC46–AC48):** Settings › OKRs › Cycle has a History box: setting changes with who, when, before and after, Undo, and the daily job's steps.
- **Snapshots (AC52):** a start snapshot when a period becomes current, a close snapshot when it closes; Undo removes them with the step.
- **Left out:** the scope chart over time (needs a snapshot per week) and comparing two periods from their close snapshots.

![Execution › Cycle › Overview](../../../public/specs/okr/built/cycle-overview.png)

![Overview › Teams](../../../public/specs/okr/built/cycle-overview-teams.png)

![Planning › Teams](../../../public/specs/okr/built/planning-teams.png)

![Planning › Coverage](../../../public/specs/okr/built/planning-coverage.png)

![Session › Look back](../../../public/specs/okr/built/session-look-back.png)

![Close › Close readiness](../../../public/specs/okr/built/close-readiness.png)

![Start next period with objectives ungraded](../../../public/specs/okr/built/start-next-warning.png)

![Objective side window › Carry-over chain](../../../public/specs/okr/built/carry-chain.png)

![Settings › OKRs › Cycle › History](../../../public/specs/okr/built/cycle-history.png)

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for cycles |
| --- | --- |
| Collaborate | A kickoff note and discussion thread on the cycle; leaders discuss date changes in the thread before the admin applies them |
| Status | Planning / Active / Closing / Closed with a countdown chip ("Planning closes in 4 days"); each team's readiness shown on the cycle: not started, drafting, in review, approved |
| Share | Kickoff announcement to everyone (in-app, email, Slack/Teams); a cycle calendar file (.ics) with planning week, check-in day, mid-cycle review and close |
| Work together | Admin and strategy lead co-own the cycle; a cycle champion per department follows up on teams that are late |
| Team planning | Each team gets a planning-week checklist with owners and due dates: retro of last cycle → draft → peer feedback → review → settle dependencies |

##### Where it lives, screens and flows

- **Navigation:** Settings › OKRs (P13); cycle picker in the top bar; planning board (P11)
- **Screens:** Cycle setup, Settings › OKRs
- **Flows:** UF1, UF3, UF8
- **Acceptance criteria:** AC1, AC13, AC46–AC48, AC52, AC53

#### F13 Permissions and visibility

##### Roles and rights

| Action | Admin | CEO / strategy lead | Unit lead | KR owner | Member | Viewer / board |
| --- | --- | --- | --- | --- | --- | --- |
| Configure cycles and settings | Yes | — | — | — | — | — |
| Create company OKRs | Yes | Yes | — | — | — | — |
| Create unit OKRs | Yes | Yes | Own unit | — | Draft only (setting) | — |
| Approve OKR sets | Yes | Yes | Child units | — | — | — |
| Edit objective / KR | Yes | Yes | Own unit | Own KR | — | — |
| Check in | Yes | Yes | Own unit | Own and shared KRs | If contributor | — |
| Override status | — | Yes | Own unit | Own KR | — | — |
| Delete | Yes | Yes | Own unit | Own KR | — | — |
| View | All | All | Public + own unit | Public + own | Public + own | Public, or as shared |

- Private OKRs are visible to the owner, the owning unit's lead, the approver and admins, and are left out of public reports (counted as "private").
- Board viewers get a read-only role limited to company OKRs and published reviews.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for permissions and visibility |
| --- | --- |
| Collaborate | A commenter role: can comment and suggest edits, cannot change values; guests (external advisors) follow in wave 3 |
| Status | Access requests: Pending, Granted, Denied, each with who decided and when |
| Share | Share with people, teams or by link; links for board members can expire on a date |
| Work together | An owner can delegate edit rights on an OKR to a contributor for one cycle; the delegation is logged |
| Team planning | During planning week the team lead can open drafting rights to every team member; they close automatically when the set is submitted |

##### Where it lives, screens and flows

- **Navigation:** Share in every side window; Settings › OKRs › Approvals and permissions
- **Screens:** Share, Settings › OKRs
- **Acceptance criteria:** AC15, AC24

#### F15 Integrations

##### Integrations by wave

| Integration | What it does | Wave |
| --- | --- | --- |
| CSV / Excel import | Import OKRs with baselines and owners; map columns; preview before saving | 1 |
| Import from Viva Goals, Perdoo, Tability exports | Mapped templates for the common export files | 1 |
| Microsoft 365 calendar | Review and planning meetings with the OKR agenda link | 1 |
| Slack, Microsoft Teams | Check-in prompts with inline entry, digest, status-change alerts | 2 |
| Jira, Linear | Link epics/issues to KRs; progress from issue completion if chosen | 3 |
| Data connectors (Google Sheets, HubSpot, Salesforce, SQL) | Auto-update KR values on a schedule, with the last sync time shown | 3 |
| Public API and webhooks | Read/write OKRs and check-ins; events for every change | 3 |

- A KR fed by a connector still accepts a confidence and a note each week; a failed sync shows the KR as stale after 7 days.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for integrations |
| --- | --- |
| Collaborate | Replies in a Slack or Teams thread about an OKR are saved to its Altely thread (wave 2) |
| Status | Sync status per connector: connected, last sync time, failed with the reason |
| Share | Altely links unfurl in Slack, Teams and Jira with a live status card |
| Work together | Jira and Linear assignees on linked issues appear as contributors on the KR |
| Team planning | Import backlog epics from Jira or Linear as candidate initiatives in the planning session |

##### Where it lives, screens and flows

- **Navigation:** Settings › Integrations; Settings › OKRs › Import
- **Screens:** Import
- **Flows:** UF1
- **Acceptance criteria:** AC17


## User flows

Eleven flows cover the whole cycle, from first import to the board report. Each step names the page and the result; the cycle diagram at the end of this section shows how they connect.

### UF1 First-time setup and import (admin, 20 minutes)

1. Settings › OKRs: pick the cycle model (quarterly in a year), the check-in day (Friday), terminology (OKR or ORBIT terms) and limits.
2. Confirm departments and teams from Settings › Organization (they already exist in Altely).
3. Import existing OKRs: upload CSV or a Viva Goals, Perdoo or Tability export → map columns → preview with errors per row → import as Draft into the planning cycle.
4. Invite owners; each gets a "Your OKRs are waiting" email with a link to P10.
5. Result: a Planning cycle with drafts, owners invited, nothing visible in reports yet.

### UF2 Draft a team OKR (team lead, 10 minutes per objective)

1. Team › OKRs → New objective. The side window opens on the Overview step.
2. Pick what it supports (company OKR or priority) from a searchable dropdown; the priority's description shows for context.
3. Write the title; the quality checker scores it live. Optional: "Suggest with Ask Altely" or "Start from template".
4. Add 2–5 key results: metric type, direction, baseline, target, unit, owner, linked initiative or priority. Hints flag task verbs and missing numbers.
5. Add work: link initiatives or workspaces, or create a new initiative.
6. Save as Draft. The planning board shows the team column with 1 draft.

### UF3 Review and approve an OKR set (department lead or CEO)

1. P11 Planning board → filter "In review" → open a team column.
2. Read each objective with its checks (green ticks or warnings) and its coverage of priorities.
3. Comment on a KR, then choose Approve, Approve with comments or Request changes.
4. When every set is approved and dependencies are settled, the admin clicks Publish cycle on the cycle start date.
5. Result: the cycle is Active; everyone gets the launch email; Home shows My OKRs.

### UF4 Friday check-in (KR owner, 2 minutes)

1. Friday 09:00: reminder in-app and email (Slack/Teams in wave 2) with "Check in now".
2. P4 opens with all my due key results in one form: last value, expected value today, input, confidence slider, note.
3. Enter values; status updates live. Mark one KR "No change" with one click.
4. If the status turns At risk, the note field asks for the blocker and an optional dependency request.
5. Submit all. A short summary confirms: 4 updated, 1 no change, team completion 6 of 8.
6. Result: events logged, charts updated, team lead sees the update in the team feed.

### UF5 Change a target mid-cycle (KR owner + approver)

1. KR side window → Edit target → a change request form opens: new value, reason, effective date.
2. Aspirational OKRs: the change applies at once and is logged. Committed OKRs: the approver gets a request.
3. Approver accepts or declines with a comment.
4. Result: the progress chart shows a marker on the date; history keeps the old and new target.

### UF6 Ask another team for help (dependency)

1. KR side window → Dependencies → Request help: team, what is needed, due date.
2. The other team lead gets a request in P4 and on their team page: Accept (with an owner) or Decline (reason).
3. Accepted: the item appears in both teams' OKRs tab and check-ins until Delivered. Declined: the requesting KR gets a risk flag and the item goes into the next review.

### UF7 Mid-cycle review (leadership, 60 minutes)

1. Week 6: the review page (P5) is auto-drafted on Monday and added to the leadership meeting agenda.
2. Leaders read the summary, then go through the at-risk list in order of impact on priorities.
3. For each item: keep, change target, drop or add support. Decisions are recorded as change requests and approved in the meeting.
4. Publish the review; it appears in Reports and the team feeds.

### UF8 Close, grade and retrospect (owners, team lead, 30 minutes per team)

1. Last week of the cycle: owners enter final values; scores are calculated.
2. Owners adjust a score only with a reason; team lead confirms.
3. Each OKR gets a retrospective (worked, did not, learned) and a decision: Done, Carry over or Drop.
4. Team retrospective: three questions and confidence accuracy.
5. Carry-overs are copied as drafts into the next planning cycle with a link back.
6. Result: the cycle moves to Closed after the close date; reports show final scores.

### UF9 Board report (CEO, 10 minutes)

1. Reports → Cycle overview → scope Company → export "Board pack" PDF.
2. Or share the published review with the board viewer role; board members see company OKRs and reviews only.

### UF10 Contributor's day 1

1. Log in → Home shows the company priorities, my team's OKRs and the KRs I contribute to.
2. Opening a KR shows why it matters (the supports chain) and the work linked to it, so the contributor can see how their tasks move the number.

### UF11 Team planning session (whole team, 90 minutes)

1. Team › OKRs → Start planning session (team lead or a facilitator). Everyone in the team gets a link; presence shows who has joined. Roles: facilitator, scribe, participants.
2. **Look back (15 min):** last cycle's scores, retro learnings, carry-overs, health metrics in red and the one-page history summary.
3. **Ideas (15 min):** each person adds candidate objectives on cards, silently first, then the facilitator groups duplicates. Company priorities and template packs sit beside the board.
4. **Vote (10 min):** dot voting, 3 votes each; the top 3 become draft objectives with an owner chosen in the room.
5. **Write key results (30 min):** small groups co-write KRs for each objective with live hints from the quality checker; the confidence poll runs on each target, and wide spreads are discussed.
6. **Link work and capacity (15 min):** add initiatives and dependency requests; the capacity bar compares planned hours with team capacity and turns amber above 85%.
7. **Submit (5 min):** the set check runs; the lead submits the set for peer feedback or review. Unfinished items stay as drafts with owners and due dates.
8. Result: one team set on the planning board, decisions and votes kept in the session record, and every participant notified of what they own.

### How the flows connect

![OKR cycle · how the ten flows connect](../../../public/specs/okr/cycle.png)

The Friday check-in runs every week; the mid-cycle review changes it through approved requests, and the close feeds carry-overs and lessons into the next plan.


## Acceptance criteria

One testable line per criterion, in EARS form. Every task in [tasks.md](tasks.md) names the IDs it satisfies; every e2e test names the ID it proves. Page-anatomy and component criteria are platform rules: see `PLAT-AC` in [anatomy.md](../../platform/design-system/anatomy.md) and [components.md](../../platform/design-system/components.md).

| ID | Was | Feature | Requirement (EARS) |
| --- | --- | --- | --- |
| OKR-AC-01 | AC1 | F1 | WHEN an admin publishes a cycle, THE SYSTEM SHALL ensure that its state becomes Active, every OKR in it is Published and each owner is notified within 1 minute. |
| OKR-AC-02 | AC2 | F2 | WHEN a team objective has no supports link, THE SYSTEM SHALL ensure that Send to review is disabled and the reason is shown. |
| OKR-AC-03 | AC3 | F3 | WHEN a KR has no linked initiative or priority, THE SYSTEM SHALL ensure that the objective cannot leave Draft. |
| OKR-AC-04 | AC4 | F3 | WHEN the first check-in is saved, THE SYSTEM SHALL ensure that the baseline field is locked and shows a lock icon with the date. |
| OKR-AC-05 | AC5 | F6 | WHEN an owner submits 5 check-ins with Submit all, THE SYSTEM SHALL ensure that 5 check-in rows and 5+ events are stored, statuses update on every page in the same session, and the team feed shows the update with who and when. |
| OKR-AC-06 | AC6 | F6 | WHEN a check-in is back-dated 10 days, THE SYSTEM SHALL ensure that it is stored with effective date and entry time, and the chart places it on the effective date. |
| OKR-AC-07 | AC7 | F7 | WHEN progress is 30 points below expected, THE SYSTEM SHALL ensure that status shows Off track on P1, P2, P7 and Home. |
| OKR-AC-08 | AC8 | F7 | WHEN an owner overrides status, THE SYSTEM SHALL ensure that a reason is required, a marker shows on the status chip, and the override clears at the next check-in. |
| OKR-AC-09 | AC9 | F7 | WHEN confidence drops by 3+ points in a week, THE SYSTEM SHALL ensure that the team lead gets an in-app alert. |
| OKR-AC-10 | AC10 | F5 | WHEN a dependency is declined, THE SYSTEM SHALL ensure that a reason is required and the requesting KR shows a risk flag. |
| OKR-AC-11 | AC11 | F8 | WHEN a KR title starts with "Launch", THE SYSTEM SHALL ensure that the quality hint "This reads like a task" appears before saving. |
| OKR-AC-12 | AC12 | F10 | WHEN a target change is requested on a committed OKR, THE SYSTEM SHALL ensure that the approver receives a request; on approval the chart shows a marker on the effective date. |
| OKR-AC-13 | AC13 | F10 | WHEN the cycle is closed, THE SYSTEM SHALL ensure that every KR has a score, each OKR has a decision, and carry-overs exist as drafts in the next cycle with an origin link; if an admin starts the next period with objectives still ungraded, Altely first lists the teams and objectives not done, the admin confirms, and those teams can still grade in the closed period. |
| OKR-AC-14 | AC14 | F14 | WHEN a user picks two dates in Compare, THE SYSTEM SHALL ensure that the page lists every changed value, status and OKR with before, after, actor and time. |
| OKR-AC-15 | AC15 | F13 | WHEN a viewer opens a private OKR link, THE SYSTEM SHALL ensure that access is denied and nothing about the OKR is shown. |
| OKR-AC-16 | AC16 | F2 | WHEN an objective with check-ins is deleted, THE SYSTEM SHALL ensure that it moves to trash for 30 days, a delete event is logged, and it can be restored. |
| OKR-AC-17 | AC17 | F15 | WHEN a CSV import has 3 bad rows, THE SYSTEM SHALL ensure that the preview lists the 3 rows with the error per row and imports the rest only on confirm. |
| OKR-AC-18 | AC18 | F12 | WHEN a KR owner misses Friday, THE SYSTEM SHALL ensure that a reminder goes out Monday 09:00 local time; after a second miss the team lead is told. |
| OKR-AC-19 | AC19 | All | WHEN two people open the same objective, THE SYSTEM SHALL ensure that each sees the other's avatar in the side window within 2 seconds. |
| OKR-AC-20 | AC20 | All | WHEN two people edit the description at the same time, THE SYSTEM SHALL ensure that both changes are kept; numbers and statuses are saved per field and never overwrite each other silently. |
| OKR-AC-21 | AC21 | F2 | WHEN a team member without edit rights suggests a new title, THE SYSTEM SHALL ensure that the owner gets the suggestion and can accept or decline; the decision is logged. |
| OKR-AC-22 | AC22 | F3 | WHEN a shared KR has contributors from 2 teams, THE SYSTEM SHALL ensure that each team checks in its own share and the owner's chart shows the roll-up and the confidence spread. |
| OKR-AC-23 | AC23 | F9 | WHEN a draft set is shared for feedback, THE SYSTEM SHALL ensure that peers can comment but not edit, and the set shows "Peer feedback" on the planning board. |
| OKR-AC-24 | AC24 | F11 | WHEN a report link is shared with a board viewer, THE SYSTEM SHALL ensure that the viewer sees only company OKRs and published reviews. |
| OKR-AC-25 | AC25 | UF11 | WHEN a team runs a planning session and submits, THE SYSTEM SHALL ensure that the set appears on the planning board, votes and decisions are stored with the session, and each new owner is notified. |
| OKR-AC-26 | AC26 | F2 | WHEN a person switches the List view, THE SYSTEM SHALL ensure that the same OKRs show with the same search and filters, and that view is kept for the person on their next visit. |
| OKR-AC-27 | AC27 | F2 | WHEN a Kanban card is dropped in another status column, THE SYSTEM SHALL ensure that the status override opens with the reason required; cancelling leaves the status unchanged. |
| OKR-AC-28 | AC28 | F2 | WHEN a Timeline bar's end is dragged, THE SYSTEM SHALL ensure that the objective's due date changes, shows in its History tab, and other viewers see it in the same session. |
| OKR-AC-29 | AC29 | F2 | WHEN Columns starts with Team and Sales is selected, THE SYSTEM SHALL ensure that the next column lists only Sales objectives, and the one after lists the selected objective's key results. |
| OKR-AC-30 | AC30 | F2 | WHEN a shared link to the List is opened, THE SYSTEM SHALL ensure that it opens in the view, grouping and filters it was shared with. |
| OKR-AC-31 | AC31 | F7 | WHEN Map is chosen in the Company OKRs box on the Overview, THE SYSTEM SHALL ensure that the company, its strategic priorities, company objectives and supporting teams show as a tree, with the same cycle and filters as Rows. |
| OKR-AC-32 | AC32 | F7 | WHEN a company objective has no key result with a team, THE SYSTEM SHALL ensure that its card shows the count in red, a dashed No team yet card sits under it, and the gap banner counts its key results. |
| OKR-AC-33 | AC33 | F7 | WHEN a team is dragged onto an objective, or Assign a team is used, THE SYSTEM SHALL ensure that the link form opens; once saved, the team card shows under the objective and the link appears in the objective's History tab. |
| OKR-AC-46 | AC46 | F1 | WHEN an admin saves the check-in day, time zone, wording, status thresholds, limits or rules, THE SYSTEM SHALL ensure that one event per changed setting is stored with the admin, time, value before and value after, and shows in Settings › OKRs › Cycle › History in the same session. |
| OKR-AC-47 | AC47 | F1 | WHEN the daily job moves a period to Closing, THE SYSTEM SHALL ensure that an event is stored on the period with actor “system”, source “job” and the state before and after. |
| OKR-AC-48 | AC48 | F1 | WHEN the trash purge deletes an objective after 30 days, THE SYSTEM SHALL ensure that an event is stored with actor “system” and the objective's title, unit and period. |
| OKR-AC-49 | AC49 | F9 | WHEN a team lead opens the Session while the next period is in planning, THE SYSTEM SHALL ensure that the look-back shows the current period (scores so far, decisions, retrospective); the last closed period only when there is no current one. |
| OKR-AC-50 | AC50 | F9 | WHEN Home › My team is opened, THE SYSTEM SHALL ensure that the session button reads “Start planning session” and no unfilled placeholder shows anywhere on the page. |
| OKR-AC-51 | AC51 | F9 | WHEN planned objectives are not linked to a strategic priority, THE SYSTEM SHALL ensure that the coverage strip shows how many planned objectives are unlinked, with a link to them. |
| OKR-AC-52 | AC52 | F1 | WHEN a period becomes current, or closes, THE SYSTEM SHALL ensure that a start (or close) snapshot of its objectives and key results is stored with owner, target, start value, weight and approval; snapshots are never edited. |
| OKR-AC-53 | AC53 | F1 | WHEN Execution › Cycle › Overview is opened during a current period, THE SYSTEM SHALL ensure that it shows the stage, days left, share on pace and scope change since start (key results added, dropped, re-targeted), each figure opening its list with who and when. |
| OKR-AC-54 | AC54 | F9 | WHEN Planning is opened, THE SYSTEM SHALL ensure that every team in scope is listed, including teams with no drafts, with draft, in review and approved counts, and the planning deadline shows in the kicker. |
| OKR-AC-55 | AC55 | F10 | WHEN an admin or a lead of a top-level unit opens Close, THE SYSTEM SHALL ensure that close readiness shows for every team: objectives graded, decisions made, retrospective written. |
| OKR-AC-56 | AC56 | F10 | WHEN an objective has been carried over two or more times, THE SYSTEM SHALL ensure that the chain shows on the objective and is counted in Reports › Cycles. |
| OKR-AC-57 | AC57 | F19 | WHEN a person adds a task to an initiative or a key result, THE SYSTEM SHALL ensure that the task has exactly one parent, an owner, a due date and status To do; it shows in that parent's task list and in the owner's My work, and Undo removes it. |
| OKR-AC-58 | AC58 | F19 | WHEN a task's status changes, THE SYSTEM SHALL ensure that the initiative's open, done and blocked counts are recalculated from its tasks, and the "Work done, outcome not moving" signal uses them. |
| OKR-AC-59 | AC59 | F19 | WHEN someone ticks Tasks in Show on a list page, THE SYSTEM SHALL ensure that the tree shows objective, key result, initiative and task, with key result tasks directly under the key result; ticked without their parents, tasks list flat with what they belong to; each page keeps its own default and each person's choice is remembered per page. |
| OKR-AC-60 | AC60 | F19 | WHEN a task is marked Blocked, THE SYSTEM SHALL ensure that Altely asks who can unblock it and creates a help request in the same step; the blocked task shows on its key result and in the team check-in. |
| OKR-AC-61 | AC61 | F19 | WHEN someone asks a person or a team for help on a task, initiative or key result, THE SYSTEM SHALL ensure that the request reaches them in the Inbox; accepting adds them as a collaborator; declining needs a reason and notifies the asker. |
| OKR-AC-62 | AC62 | F19 | WHEN Home › My team is opened, THE SYSTEM SHALL ensure that Help wanted lists the team's open help requests and those sent to the team, with who asked, for what and since when, and anyone in the organisation can offer to help. |
| OKR-AC-63 | AC63 | F19 | WHEN a person joins a task, THE SYSTEM SHALL ensure that they become a collaborator, see it in My work and are notified of its comments and status changes. |
| OKR-AC-64 | AC64 | F19 | WHEN a task or initiative is discussed, THE SYSTEM SHALL ensure that comments, mentions, replies, reactions, resolve and kudos work as on objectives and key results (F18). |
| OKR-AC-65 | AC65 | F19 | WHEN a person opens Home › Me, THE SYSTEM SHALL ensure that My work lists their check-ins due and their tasks due this week, owned or collaborating, overdue first, each completable in place. |
| OKR-AC-66 | AC66 | F19 | WHEN an initiative owner posts an update, THE SYSTEM SHALL ensure that it shows on the initiative, in the team feed and in the weekly digest, with any help needed. |
| OKR-AC-67 | AC67 | F19 | WHEN tasks are released, THE SYSTEM SHALL ensure that each existing Follow-up action becomes a task on the same key result with the same owner, due date and status; asks keep accept and decline and can target a task or a person. |
| OKR-AC-68 | AC68 | F19 | WHEN a task changes, THE SYSTEM SHALL ensure that the key result's progress does not change unless its progress source is "initiatives"; task completion shows beside the key result. |
| OKR-AC-69 | AC69 | F20 | WHEN someone opens Teams in the rail, THE SYSTEM SHALL ensure that All teams lists every team with its lead, members, share of key results on track, checked in this week, blocked tasks, help from and to it, and initiatives it contributes to; their own teams come first and a row opens the team page. |
| OKR-AC-70 | AC70 | F20 | WHEN someone opens Home › My team, THE SYSTEM SHALL ensure that it opens the team page of their team (the same page, not a copy); a person in several teams picks which. |
| OKR-AC-71 | AC71 | F20 | WHEN a team page's Overview is opened, THE SYSTEM SHALL ensure that it shows on track, blocked tasks, help wanted and what moved, the team's key results, who is on what including helpers from other teams, and help wanted from and to the team; Team check-in starts the team check-in. |
| OKR-AC-72 | AC72 | F20 | WHEN a team page's OKRs tab is opened, THE SYSTEM SHALL ensure that it is the Execution list scoped to that team with the Show switch (default Objectives · Key results); shared key results name the other teams. |
| OKR-AC-73 | AC73 | F20 | WHEN a team page's Work tab is opened, THE SYSTEM SHALL ensure that it lists initiatives the team owns and those it contributes to (marked Contributing, with what it delivers), with their tasks; Show defaults to Initiatives · Tasks and Ours · Contributing · All filters the list. |
| OKR-AC-74 | AC74 | F20 | WHEN an initiative's owner or the owning team's lead adds a contributing team with a contact and what it delivers, THE SYSTEM SHALL ensure that the initiative shows on that team's Work tab, the contact is notified, and Undo removes the team. |
| OKR-AC-75 | AC75 | F20 | WHEN a member of a contributing team works on an initiative, THE SYSTEM SHALL ensure that they can add, take and complete its tasks and comment, but status, check-ins, close and delete stay with the owning team. |
| OKR-AC-76 | AC76 | F20 | WHEN a team page's Members tab is opened, THE SYSTEM SHALL ensure that it lists members with role, key results owned, tasks open and last check-in, and Helping us lists people from other teams on the team's tasks; editing members stays in Settings › Organization › Teams. |
| OKR-AC-77 | AC77 | F20 | WHEN a member of team B owns a task on team A's initiative, THE SYSTEM SHALL ensure that the task shows on team A's Work tab, on team B's Work tab and in the person's My work. |
| OKR-AC-78 | AC78 | F20 | WHEN someone tries to create a task without an initiative or key result, THE SYSTEM SHALL ensure that Altely does not allow it; every task needs one of the two as its parent. |
| OKR-AC-79 | AC79 | F20 | WHEN a team page's Help wanted tab is opened, THE SYSTEM SHALL ensure that it lists open help requests from and to the team with who, what and since when, and Accept, Decline and Offer help work as in F19. |

## Non-functional requirements

| Area | Requirement |
| --- | --- |
| Performance | P1–P4 load in under 1.5 s for 500 OKRs and 2,000 KRs; check-in save under 300 ms |
| Scale | 2,000 users, 200 teams, 10 years of history per organisation |
| History | Events are append-only and kept for the life of the account; compare queries return in under 3 s |
| Security | Row-level access by organisation and visibility; SSO (SAML/OIDC) on business plans; audit export for admins |
| Privacy | GDPR: data in the EU by default, deletion pseudonymises events, OKR data is never used to train models |
| Accessibility | WCAG 2.1 AA; status is never shown by colour alone (icon + word) |
| Localisation | English first; terminology settings (OKR or ORBIT terms); dates and numbers follow the user's locale |
| Desktop first | Mobile views come later, as decided for the whole product |

## Open questions

- Should individual OKRs be offered at all, or only team OKRs with personal contributions?
- Which approver applies when a team sits under two departments?
- Are back-loaded expected-progress curves needed in wave 1, or only the straight line?
