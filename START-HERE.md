# Betelos handover — start here

This folder is the starting repo for building Betelos with Claude Code. Follow the steps in order.

## What is in the folder

| Path | What it is |
| --- | --- |
| `CLAUDE.md` | Instructions Claude Code reads automatically in every session |
| `docs/handover.md` | The full handover doc. **You add this in step 2** |
| `docs/decisions.md` | Decision log, three entries to start |
| `reference/prototype.html` | The working prototype (open in a browser; read-only reference) |
| `reference/website/` | Landing page, sign up and sign in designs (chosen version) for wave 9 |
| `reference/mockups/` | Screenshots of the chosen designs and the prototype |
| `.env.example` | Environment variables the app needs |
| `.gitignore` | Keeps secrets and build output out of git |

## Step 1 — Create the repo

1. Create a private GitHub repo, for example `betelos-app`.
2. Unzip this folder, then in a terminal:

```bash
cd betelos
git init
git add .
git commit -m "Handover: prototype, instructions, docs"
git branch -M main
git remote add origin git@github.com:<you>/betelos-app.git
git push -u origin main
```

## Step 2 — Add the handover doc

If you already exported it before, export it again: waves 5–9 were added. Open the doc "Betelos — Claude Code handover" (https://claude.ai/artifact/9arK9rQsTE3X5vW47Ev29t), use Export under the doc's name → Markdown, save the file as `docs/handover.md`, then commit and push it.

Do this again whenever you change the doc, so Claude Code always reads the latest version.

## Step 3 — Create Supabase and Vercel

1. **Supabase:** new project, region **EU (Frankfurt)**. Copy the project URL, anon key and service role key.
2. **Vercel:** import the GitHub repo. Region for functions: Frankfurt (fra1). Add the three Supabase values as environment variables (Production and Preview).
3. Locally: copy `.env.example` to `.env.local` and fill in the same values.
4. Microsoft sign-in can wait until wave 4; leave the Azure values empty for now.

## Step 4 — Start Claude Code

1. Install Claude Code (follow the Quickstart on docs.claude.com) and sign in.
2. Install the GitHub CLI and run `gh auth login`, so Claude Code can push branches and open pull requests.
3. In the repo folder run `claude`. It reads `CLAUDE.md` by itself.
4. Model: use Opus for waves 1 and 2 (schema, RLS, domain rules). Sonnet is fine for page work in waves 3 to 9.

## Step 5 — Run the waves

Paste one prompt per wave. Wait for the pull request, review it (step 6), merge, then go on.

**Wave 1 — app foundation**

```
Read CLAUDE.md and docs/handover.md in full, and open reference/prototype.html.
Then propose a plan for wave 1 only (sections 3, 4, 5, 7, 8 and the wave 1 list in section 10):
Next.js scaffold, tokens, AppShell, Supabase schema for orgs/units/members with RLS,
seed.sql built from the prototype's Northwind data, UnitSwitch, PageHeader, ContentBox,
FilterBar, ViewSwitch, DataTable, StatusPill, Toast, Modal, and Settings › Organization.
Show me the plan and the list of migrations before writing code. Then build it in small PRs.
```

**Wave 2 — strategy core**

```
Wave 1 is merged. Plan and build wave 2 from docs/handover.md: pillars, objectives
(company and department, one table), key results, initiatives, lib/domain progress and
status with unit tests, Plan (Outline, List, Kanban), plan versions (live + draft, publish),
company Foundation with tabs and edit per tab, the events table and writeWithEvents.
Match the prototype functions vOutline, ftTabs, pvInit. Plan first, then PRs.
```

**Wave 3 — cascade**

```
Plan and build wave 3 from docs/handover.md: department foundations (inherit + extend,
checks, approval flow, versions), History tab (Timeline, Compare), Strategy tree
(Tree, Chart, Matrix, Cascade), unit switch behaviour on every strategy page,
Check-ins, Health, KPIs. Read vDeptFnd, dfOverview, fhTimeline, fhCompare, vStree and
scStratAfter in the prototype. All wave 3 acceptance tests in section 11 must pass.
```

**Wave 4 — home and people**

```
Plan and build wave 4 from docs/handover.md: Home dashboards (My, Team, Department,
Organization) with Five answers, Inbox, Goals with Team goals, My work, Values and
shout-outs, Templates library, Work (workspaces, sprints, tasks), Microsoft 365 calendar.
```

**Wave 5 — plan views and strategy map**

```
Wave 4 is merged. Plan and build wave 5 from docs/handover.md: Plan Timeline and Columns
views; Strategy map (Columns, Cascade); Map viewer, Contributions, Plan alignment,
Dependencies and risks with drill-down; Strategy builder with checks and suggestions;
Framework packs in Settings (level names, meetings, scorecard). Read vOutTl, vMapCols,
vMapCascade, vMView, vMContrib, vMPlans, vMRisk, vMDrill, vBuilder, vSettings and vFw in
the prototype. All wave 5 acceptance tests in section 11 must pass. Plan first, then PRs.
```

**Wave 6 — meetings and operating rhythm**

```
Plan and build wave 6 from docs/handover.md: Operating rhythm (13-week grid), This week,
My week (tasks per day against capacity), meetings list and calendar, run a meeting
(agenda, scorecard, KPIs, history), meeting templates editor, Notes, Actions and
decisions, Issues (rank and solve), weekly Scorecard. Read vMeetings, vLRhythm, vLWeek,
vMyWeek, vCal, vMHist, vTplEdit, vMNotes, vMActions, vIssues and vScorecard.
All wave 6 acceptance tests must pass. Plan first, then PRs.
```

**Wave 7 — governance**

```
Plan and build wave 7 from docs/handover.md: Risk register (list and matrix, score),
Board and committees, Board packs (edit and read mode, who has read), Report templates,
Investor updates. Read vRisks, vCommittees, vBoard, vPack, vRtpl and vInvUpd.
All wave 7 acceptance tests must pass. Plan first, then PRs.
```

**Wave 8 — portfolio and settings**

```
Plan and build wave 8 from docs/handover.md: Portfolio (roadmap and capacity fit),
Planner, initiative project view, workspace and sprint detail tabs, company templates
draft -> publish, Overview dashboard; Settings > Users (invite, CSV import),
Notifications (weekly digest and reminders by email, Slack, Teams), Integrations
(KPI data sources). Read vPortfolio, vPlanner, vLProj, vWs, vSprints, vHub, vLibrary,
vOverview, vAdmin and vDs. All wave 8 acceptance tests must pass. Plan first, then PRs.
```

**Wave 9 — public site and go-live**

```
Plan and build wave 9 from docs/handover.md: landing page, sign up, sign in and password
reset from reference/website (the chosen version), onboarding (create organisation,
write the foundation, invite leaders), Excel/CSV import, Microsoft sign-in, plans and
billing (ask me which billing provider before building it), transactional email, a
permissions and RLS audit, monitoring and backups. All wave 9 acceptance tests must pass.
```


**Next — prototype parity**

The build does not yet look or behave like the prototype. Follow `docs/parity/README.md`: build the shared pieces (item drawer, segmented view switch, overview box, map canvas), then bring each page to parity with its checklist. The prompt is in that README.

**Plan › Heat map**

The spec is in `docs/heatmap.md` and the working view is in `reference/prototype.html` (Strategy › Plan › Heat map). Paste:

```
Read docs/heatmap.md in full and open reference/prototype.html at Strategy › Plan › Heat map.
Plan and build the Plan › Heat map view: the four row modes (Initiatives and tasks, Initiatives
only, Tasks only, KPIs), department columns that follow the unit switch, the health column, and
the Objective and Pillar filters on the same line as search. Match the prototype functions vHeat,
hmRows, hmIniCell, hmTaskCell, hmKpiRows, hmHealthIni and hmBar. Put the status rules in
lib/domain with unit tests. Show me the plan first, then build it in small PRs. All acceptance
tests in docs/heatmap.md must pass.
```

## Step 6 — Review every pull request

- Open the Vercel preview link on the PR and compare with `reference/prototype.html` side by side at the same width.
- Check the PR's screenshots and that tests are green.
- If something differs on purpose, make sure it is in `docs/decisions.md`.
- Ask for changes in the PR or in the Claude Code session; merge when it matches.

## Step 7 — Go live

1. Point the domain at Vercel and set it as the production domain.
2. In Supabase: turn on daily backups, add the production URL to Auth redirect URLs, check that RLS is on for every table (Security Advisor).
3. Create your real organisation, invite users, and keep the Northwind seed only in a separate demo project.
