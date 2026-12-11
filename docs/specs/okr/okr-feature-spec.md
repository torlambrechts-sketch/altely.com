# Altely OKR feature specification

Dec 10, 2026 · @Tor

Web version: [altely.com/specs/okr-feature-spec.html](https://altely.com/specs/okr-feature-spec.html)

## Changelog

Newest first. Each change to this document gets a line here; references point to the section changed and the commit of the web version.

| Version | Date | Change | References |
| --- | --- | --- | --- |
| 17 | 11 Dec 2026 | Every remaining narrow mockup replaced by a 1440 px desktop wireframe, in the doc and on the web page; 17 new wireframes with a specification each: objective and key result side windows (incl. History and Discussion tabs), all forms, Execution Cards, Kanban, Timeline and states, team check-in mode, initiatives workload; feature sections now show the Columns cards and Home signal cards; old site map image removed | Mockups; Page wireframes and specification › Side windows, forms and views (new); Feature specifications: shared rules; feature sections; [7715fad](https://github.com/torlambrechts-sketch/betelos/commit/7715fad) |
| 16 | 11 Dec 2026 | Page map and layout made consistent with the app: the spec now follows the app's modules (Home, Strategy, Execution, Follow-up, Inbox, Reports, Settings); one fixed top stack on every page; navy overview box replaced by a white summary strip; only group sections and side panels collapse; a view change replaces only the content box; 36 page wireframes at canvas scale with a specification each (also on the design canvas); feature mockups redrawn in the new shell; AC43–AC45 | Navigation and site structure; Page anatomy; Page wireframes and specification (new); Shared components; Visual style › Components; feature sections renamed to app pages; AC43–AC45; [4350ed6](https://github.com/torlambrechts-sketch/betelos/commit/4350ed6) |
| 15 | 10 Dec 2026 | Page anatomy: one place for pages, views, filters and actions, after the build put views in the sidebar, the tabs and every box. Views only in the page toolbar's view switch; group, sort and fields in Display; Export in ⋯; Bulk edit on selection; List view renamed Table; cycle and team pickers in the page header; anatomy figure; affected screens redrawn | Navigation and site structure › Page anatomy; Shared components; Execution views; AC39–AC42; [fbb0f46](https://github.com/torlambrechts-sketch/betelos/commit/fbb0f46) |
| 14 | 10 Dec 2026 | Mockups and layout matched to the design canvas: no section sidebar (module pages are tabs, Planning and Library added), top bar with breadcrumb, Ask Altely, organisation button and avatar, blue kicker header, #F4F6FB page, floating side panel; all screens redrawn | Visual style › Layout, Colour, Type, Shape; Navigation and site structure; all screens; [bcc4f2f](https://github.com/torlambrechts-sketch/betelos/commit/bcc4f2f) |
| 13 | 10 Dec 2026 | Standard map component (MapCanvas): pointer and hand tools, zoom and fit, level of detail, layers, minimap, drag and drop, keyboard and saved view; company map uses it; AC34–AC38 | Shared rules › Map component; Shared components; Strategy › Company OKRs › Company OKR views; AC34–AC38; [1cea270](https://github.com/torlambrechts-sketch/betelos/commit/1cea270) |
| 12 | 10 Dec 2026 | Map view for company OKRs on the Overview (Rows \| Map), like the plan map, with team coverage gaps; AC31–AC33 | Strategy › Company OKRs › Company OKR views; AC31–AC33; [c482642](https://github.com/torlambrechts-sketch/betelos/commit/c482642) |
| 11 | 10 Dec 2026 | Content scales to the full window width with room on the sides (no 1200 px cap); icon rail text updated to the peak mark | Visual style › Layout (Content, Icon rail); style sheet; [f0826dd](https://github.com/torlambrechts-sketch/betelos/commit/f0826dd) |
| 10 | 10 Dec 2026 | Changelog added at the top of the document | Changelog; [237ea85](https://github.com/torlambrechts-sketch/betelos/commit/237ea85) |
| 9 | 10 Dec 2026 | List views: Cards, Kanban, Timeline and Columns on Execution, with rules and AC26–AC30 | Execution › List views; AC26–AC30; [18e299b](https://github.com/torlambrechts-sketch/betelos/commit/18e299b) |
| 8.1 | 10 Dec 2026 | Web version moved to altely.com | Byline; [e6816e0](https://github.com/torlambrechts-sketch/betelos/commit/e6816e0) |
| 8 | 10 Dec 2026 | Features grouped by the app menu: menu pages as main sections, features under them | Feature specifications; [4621265](https://github.com/torlambrechts-sketch/betelos/commit/4621265) |
| 7.1 | 10 Dec 2026 | Web version served from the app (public/specs) | [PR #57](https://github.com/torlambrechts-sketch/betelos/pull/57) |
| 7 | 10 Dec 2026 | Peak logo in every screen and on the brand board | Visual style › Logo and brand colour; [ebae1aa](https://github.com/torlambrechts-sketch/betelos/commit/ebae1aa) |
| 6 | 10 Dec 2026 | Renamed from Betelos to Altely; logo and colour board added | Title; Visual style; [362d702](https://github.com/torlambrechts-sketch/betelos/commit/362d702) |
| 5 | 10 Dec 2026 | All mockups in the app's style; Visual style section with tokens | Visual style; Mockups; [2e7fe31](https://github.com/torlambrechts-sketch/betelos/commit/2e7fe31) |
| 4 | 10 Dec 2026 | One section per feature; navigation and site structure | Navigation and site structure; [de6a65f](https://github.com/torlambrechts-sketch/betelos/commit/de6a65f) |
| 3 | 10 Dec 2026 | Wireframes for every page, form, graph and view | Mockups; [75e2d39](https://github.com/torlambrechts-sketch/betelos/commit/75e2d39) |
| 2 | 10 Dec 2026 | Collaboration, status, sharing and team planning added to every feature | Shared rules; each feature; [a81a2b1](https://github.com/torlambrechts-sketch/betelos/commit/a81a2b1) |
| 1 | 10 Dec 2026 | First version: research, benchmark of 20 platforms, features, flows, data model and acceptance criteria | Whole document; [40b0d3d](https://github.com/torlambrechts-sketch/betelos/commit/40b0d3d) |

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

## Research foundations

The evidence says goals work when they are specific, hard, accepted and paired with frequent feedback. Strategy fails less on alignment than on understanding, coordination across teams and adapting mid-course. Altely is designed around those findings rather than around OKR ritual.

### Where OKRs come from

| Year | Milestone | What it added |
| --- | --- | --- |
| 1954 | Peter Drucker, *The Practice of Management*: management by objectives (MBO) | Goals agreed between manager and employee |
| 1968–1990 | Locke and Latham build goal-setting theory | The evidence base for specific, difficult goals plus feedback |
| 1970s–1983 | Andy Grove runs "iMBOs" at Intel and describes them in *High Output Management* | The objective + measurable key results format, short cycles |
| 1999 | John Doerr introduces OKRs at Google | Public OKRs, 0–1.0 scoring, committed vs aspirational goals |
| 2018 | Doerr, *Measure What Matters* | Mainstream adoption and the CFR habit (conversations, feedback, recognition) |

### Goal-setting theory: what the evidence supports

- **Specific, difficult goals beat "do your best".** Locke and Latham's review reports meta-analytic effect sizes of d = 0.52–0.82 for difficulty and 0.42–0.80 for specific hard goals over "do your best" goals ([Locke & Latham 2002](<https://goal-lab.psych.umn.edu/orgpsych/2020/readings/5.%20Motivation/Locke%20&%20Latham%20(2002).pdf>)).
- **Performance only drops when ability or commitment runs out.** Very hard goals help until people lack the skill or stop believing in them (same source).
- **Feedback is a multiplier.** Specific hard goals combined with feedback outperform the same goals without feedback ([Mento, Steel & Karren 1987 meta-analysis](https://zenodo.org/records/1258559/files/article.pdf)).
- **Overload cancels the effect.** Goals improved performance only when role overload was low ([Locke & Latham 2006](https://home.ubalt.edu/tmitch/642/Articles%20syllabus/locke%20latham%20new%20dir%20GS%20curr%20dir%20psy%20sci%202006.pdf)). That is the scientific case for a hard cap on the number of OKRs.
- **Known side effects** (from the wider literature, cited from memory): narrow goals can crowd out unmeasured work, invite gaming, and push risk-taking when tied to pay (Ordóñez et al., *Goals Gone Wild*, 2009). Mitigations: health metrics beside key results, separating OKR scores from compensation, and reflection at close.

### Strategy execution research

- **Most strategies lose value in delivery.** Companies realise on average only 63% of the financial value their strategies promise ([Mankins & Steele, HBR 2005](https://www.bain.com/ja/insights/turning-great-strategy-into-great-performance)). Their fixes: make priorities explicit, decide resources early, monitor performance continuously.
- **People do not know the priorities.** In a survey of 11,000+ managers in 400+ companies, only a third could name their firm's top three priorities ([London Business School](https://www.london.edu/news-and-events/news/two-thirds-of-senior-managers-cant-name-their-firms-top-priorities)). Even among managers who helped set the goals, only about half could name them ([Fortune](https://fortune.com/2015/12/08/company-priorities-communication-strategy/)).
- **Execution is not alignment.** Sull, Homkes and Sull found that execution depends more on coordination across units and adapting to change than on cascading goals down the hierarchy ([HBR 2015 abstract](https://library.au.int/fr/node/425701)). Cross-team commitments break down because people take on more than they can deliver and feel they cannot say no ([LBS](https://london.edu/news/two-thirds-of-senior-managers-cant-name-their-firms-top-priorities)).
- **A rhythm keeps strategy alive.** Practitioner data and the OKR vendors agree that weekly check-ins and regular reviews separate working programmes from dead spreadsheets; Doerr's CFR habit is the same idea.

### Design implications for Altely

| Finding | What Altely does |
| --- | --- |
| Specific, measurable goals work | Key results require a metric, a baseline, a target and a date; the quality checker flags vague wording |
| Hard but credible goals work; overload kills them | Committed vs aspirational type; a soft cap of 3 objectives and 5 key results per team; a workload warning per owner |
| Feedback multiplies the effect | Weekly Friday check-in with value, confidence and a note; progress charts; comments and reactions |
| People cannot name the priorities | Company priorities pinned on Home and on every team page; each OKR shows the priority it supports |
| Coordination across teams fails | Dependencies and shared key results with a contributing team that must accept; blocked items surface in the review |
| Adapting beats sticking to plan | Mid-cycle review with logged changes (target change, drop, add) and a reason |
| Side effects of narrow goals | Health metrics beside OKRs; OKR scores are never fed into pay; a reflection at close |
| Strategies leak value in delivery | Every key result links to initiatives and work items, so progress and effort can be compared |

## Benchmark of 20 platforms

No platform joins strategy, team OKRs, weekly check-ins and the actual work in one place for companies of 100–1,000 people. Enterprise suites (WorkBoard, Workpath, Cascade) are heavy and quote-only. Light tools (Tability, Perdoo, Weekdone) stop at goals. Work tools (Asana, Atlassian, ClickUp, monday.com) treat goals as a side feature. That gap is Altely's position.

**Market changes to note:** Microsoft retired Viva Goals on 31 December 2025 ([Microsoft Learn](https://learn.microsoft.com/en-gb/viva/goals/goals-retirement)). WorkBoard bought Quantive on 28 May 2025, and Quantive is no longer sold on its own ([Rework](https://resources.rework.com/ja/tools/performance-management/best-okr-software-2026), [Hackceleration](https://hackceleration.com/labs/best/okr-software)). Both leave customers looking for a new home.

### Feature matrix

Yes = core feature, Part = limited or add-on, — = not offered. Ratings come from vendor pages, reviews and comparison sites read in December 2026; feature details are partly from general product knowledge and should be checked against each vendor before use in sales material.

| # | Platform | Category | Strategy layer | Alignment tree | Check-ins + confidence | Auto-updated KRs | Linked to work | Reviews / meetings | AI assistance |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | WorkBoard (incl. Quantive) | Enterprise strategy execution | Yes | Yes | Yes | Yes | Part | Yes (business reviews) | Yes |
| 2 | Perdoo | OKR + KPI | Yes (strategy map) | Yes | Yes | Part | Part (initiatives) | Part | Part |
| 3 | Tability | Light OKR, check-in focus | Part | Yes | Yes | Yes | Part | Part | Yes |
| 4 | Profit.co | OKR suite + tasks + performance | Yes (BSC, Hoshin) | Yes | Yes | Yes | Yes | Part | Yes |
| 5 | Mooncamp | OKR + strategy, mid-market | Yes | Yes | Yes | Part | Part | Part | Part |
| 6 | Workpath | Enterprise strategy execution | Yes | Yes | Yes | Part | Part | Yes | Part |
| 7 | Weekdone | Weekly plans + OKRs | — | Yes | Yes (weekly PPP) | — | Part | Part | — |
| 8 | Lattice Goals | Goals inside HR suite | — | Yes | Yes | Part | — | Part (1:1s) | Yes |
| 9 | 15Five | Goals inside HR suite | — | Part | Yes (weekly check-in) | — | — | Part (1:1s) | Yes |
| 10 | Betterworks | Enterprise performance + goals | Part | Yes | Yes | Part | — | Part | Yes |
| 11 | Leapsome | Goals inside people platform | — | Yes | Yes | Part | — | Part | Yes |
| 12 | Peoplebox | OKR + performance | Part | Yes | Yes | Yes | Part | Yes | Yes |
| 13 | Cascade | Strategy planning + execution | Yes | Yes | Yes | Yes | Part | Part | Yes |
| 14 | ClearPoint Strategy | Strategy and scorecard reporting | Yes (BSC) | Yes | Part | Part | Part | Yes (report books) | Part |
| 15 | Asana Goals | Work management | Part | Yes | Part | Yes (from projects) | Yes | — | Yes |
| 16 | Atlassian Goals / Jira Align | Work management | Part (Jira Align) | Yes | Yes (weekly updates) | Part | Yes (Jira) | — | Yes |
| 17 | monday.com | Work management | Part | Part | Part | Yes (from boards) | Yes | — | Yes |
| 18 | ClickUp Goals | Work management | — | Part | — | Yes (from tasks) | Yes | — | Yes |
| 19 | Ninety | Operating system (rocks, scorecard) | Yes (vision page) | Part | Yes (weekly scorecard) | Part | Part (to-dos) | Yes (weekly meeting) | Part |
| 20 | Teamflect | Goals inside Microsoft Teams | — | Part | Yes | — | Part | Part (1:1s) | Part |

### What the best ones do well

| Capability | Best example | How they do it | Altely adopts |
| --- | --- | --- | --- |
| Executive business review | WorkBoard | AI drafts a review of what moved, what is at risk and why, before the meeting | Auto-drafted cycle review and weekly digest |
| Data-driven key results | Quantive, Tability | Key results connect to a data source and update without a manual check-in | Data connectors in wave 3; manual first |
| Check-in habit | Tability, Weekdone | Short weekly prompts in Slack/Teams, confidence plus a one-line note | Friday check-in from inbox, Slack or Teams |
| Strategy map | Perdoo, Cascade | A visual of vision, priorities and goals with live status | Strategy tree page with OKR status overlay |
| OKRs separate from KPIs | Perdoo | Health metrics are tracked beside OKRs, not as OKRs | Health metrics on team pages and in reviews |
| Goals linked to work | Asana, Atlassian | Progress rolls up from projects and issues | Initiatives and workspaces under key results, with effort vs progress |
| Weekly operating meeting | Ninety | Scorecard, rocks, issues, to-dos in one agenda | OKR block in the Altely weekly meeting template |
| Templates and coaching | Profit.co, Mooncamp | OKR libraries and quality hints while writing | OKR library by function + a quality checker |

### Common gaps Altely closes

1. Strategy and OKRs live in one tool and the work in another, so effort and progress are never compared.
2. History is thin: few tools can show what changed between two dates, and who changed it.
3. Cross-team dependencies are comments, not objects with an accepting owner.
4. Mid-market buyers get either a toy or an enterprise project with quote-only pricing.

## Navigation and site structure

OKR work is spread over the app's modules: Home, Strategy, Execution, Follow-up and Reports on the icon rail, Inbox as the bell in the top bar and Settings at the bottom of the rail. Every objective and key result opens in the same side window from any page. Each page and tab has a wireframe and specification under Page wireframes and specification.

**Rail and tabs:** Home · Strategy · Execution · Follow-up · Reports on the icon rail, Settings at its foot and Inbox as the bell in the top bar. Each module has one row of uppercase tabs under the top bar: Home (Company · My team · Me), Strategy (Foundation · Company OKRs · Alignment · Initiatives · History), Execution (Execution · Cycle), Follow-up (For me · All), Inbox (Inbox · Settings), Reports (Overview · Teams · Cycles · Compare · Mid-cycle review · Board pack · Saved) and Settings (Organization · OKRs · Integrations). Where a tab has sections (Cycle, Organization, OKRs), they are a section switch at the left of the toolbar, never a second tab row. The period and team pickers sit in the page header; views, search and filters in the page toolbar (see Page anatomy).

### Site map

### Navigation model

| Element | Where | What it does |
| --- | --- | --- |
| Rail | Left: 72 px navy icon rail with the peak logo tile; no section sidebar, so a module's pages are the tabs under the top bar | Home · Strategy · Execution · Follow-up · Reports; Settings at the bottom; Inbox is the bell in the top bar; the current module is a white tile |
| Top bar | Top of every page | Collapse button, breadcrumb, Ask Altely (search and questions), organisation button, inbox, person menu. Never pickers, filters or views |
| Page tabs | Under the top bar, uppercase, underlined | The module's tabs only, never views. Home: Company · My team · Me; Strategy: Foundation · Company OKRs · Alignment · Initiatives · History; Execution: Execution · Cycle; Follow-up: For me · All; Inbox: Inbox · Settings; Reports: Overview · Teams · Cycles · Compare · Mid-cycle review · Board pack · Saved; Settings: Organization · OKRs · Integrations |
| View switch | Right end of the page toolbar, once per page | The page's views as one segmented control: Table · Cards · Kanban · Timeline · Columns, or Rows · Map, Tree · Chart, as the page allows; never a menu item, tab or per-box control. Below 1024 px it collapses to a “View: Table ▾” menu in the same place. The choice is kept per person and in the URL |
| Side window | Opens over the page from the right | Objective (P7), key result (P8) and every form; the list row stays highlighted; Esc or × closes it |
| Breadcrumb | In the top bar on every page | Altely / Module / Tab, for example Altely / Strategy / Company OKRs; with a section, Altely / Execution / Cycle / Planning; when the tab has the module's name only Altely / Module is shown, so no word repeats. Each part is a link; views are not part of it |
| Deep links | Every page, tab, view and side window has its own URL | Share links open the same place with the viewer's permissions, for example `/s/okrs/list?okr=O-142` |

#### Page anatomy and where views go

Every page in every module (Strategy, OKRs, Teams, Work, Meetings, Insights) is built from the same nine parts in the same order, so pages, views, filters and actions are always in the same place.

1. **Icon rail:** Home · Strategy · Execution · Follow-up · Reports; Settings at the bottom. Modules only.
2. **Top bar (72 px):** collapse, breadcrumb Altely / Module / Page, Ask Altely, organisation button, inbox bell, person menu.
3. **Tab row (48 px):** always present, directly under the top bar, uppercase; the module's tabs (Home: Company · My team · Me). One row only, never views.
4. **Page header:** kicker (organisation · period · week · days left) with help; title = the tab's name, or the section's name on pages with sections. No description line, no chips.
5. **Header actions, right, in this order:** period picker, team picker, secondary buttons, one primary button, ⋯ (Export and rare actions).
6. **Summary strip (optional):** one white box with 3–4 numbers in a row. There are no navy boxes.
7. **Page toolbar (38 px):** section switch at the left on pages with sections (Cycle: Planning · Session · Close · Library · Trash), then Search, Filter with the count of active filters and the number shown; the view switch and Display at the right.
8. **Content:** the main content box(es). Groups inside are collapsible sections, open by default. Main boxes have no collapse button.
9. **Side panel (optional):** a 360 px column on the right; the only kind of box with a collapse button.

![Page regions: the same stack on every page](../../../public/specs/okr/pages/w-page-regions.png) — wireframe source: [wireframes/w-page-regions.html](wireframes/w-page-regions.html)

**Never:**

- a section sidebar, or views listed as menu items;
- views as page tabs: Outline, Kanban, Heat map and Map are views of one page, not pages;
- a second row of tabs, or tabs placed under the page header or under a summary;
- navy or coloured boxes: navy is only for the rail, primary buttons, the active view and a selected item;
- a collapse button on a main content box;
- search, filter, view switch, group, export or bulk edit repeated inside each box or group;
- a view change that moves, hides or adds anything outside the content box;
- a grouping offered as a view or tab: “Strategy” (group by strategic priority) is a Display choice, not a view;
- chips or summaries in the page header (“24 days left” goes in the kicker; numbers go in the summary strip);
- a breadcrumb that repeats a word, such as Execution / Execution.

**Example, Execution:** rail Execution; tabs EXECUTION · CYCLE; breadcrumb Altely / Execution; header Q2 FY27 and My teams pickers, Share view, New objective, ⋯; toolbar Search · Filter · Table | Cards | Kanban | Timeline | Columns | Heat map | Map · Display (group by strategic priority, team, owner or none); content one box “All OKRs” with a collapsible section per strategic priority. Acceptance criteria: AC39–AC45.

**Top of the page, the same on every page:** top bar 72 px · 16 px · tab row 48 px · 24 px · page header · 20 px · summary strip (if any) · 16 px · toolbar · 16 px · content. Everything starts on the same left edge: 48 px from the rail at 1440 px, 32 px from 1024 px, 16 px below. Nothing sits outside that edge, the tabs included. The tab row is never placed under a summary or inside a box, and the header never changes when the view changes.

**Boxes:** white, radius 12, 1 px line border, a 56 px header with the title (18 px bold) and a count, body padding 20 px. Dashboard tabs (Home) use a row of four signal cards, then the main box with a side panel (two thirds and one third), then full-width boxes; gaps are 16 px. Collapsible group sections and side panels are open by default and remember the person's choice.

**Views change the content only:** switching Rows ↔ Map or Table ↔ Cards replaces the body of the content box and nothing else. The tab row, header, summary strip and toolbar keep their size and place. Tools that belong to one view (map pointer, hand, zoom and layers; the Columns view's “Start with”) sit at the right of the content box header.

### Where each feature lives

| Feature | Main place in the app | Also appears in |
| --- | --- | --- |
| F1 Cycles | Settings › OKRs › Cycle; Settings › Organization › Periods | Period picker in page headers; Execution › Cycle |
| F2 Objectives | Execution (Table), objective side window | Strategy › Company OKRs; Home tabs |
| F3 Key results | Key result side window | Execution; Home › Me (check in) |
| F4 Initiatives and linked work | Strategy › Initiatives | Key result side window › Work tab; Execution › Columns |
| F5 Alignment and dependencies | Strategy › Alignment | Execution › Columns and Map; Cycle › Planning |
| F6 Weekly check-ins | Home › Me (Check in now) | Home › My team; key result side window; Inbox |
| F7 Progress, status and confidence | Every OKR row and side window | Summary strip on Strategy › Company OKRs and Reports › Overview |
| F8 Quality checker and AI | Objective and key result forms | Cycle › Session; Cycle › Planning |
| F9 Planning and approval | Execution › Cycle › Planning | Cycle › Session |
| F10 Reviews | Execution › Cycle › Close; Reports › Mid-cycle review | Reports › Board pack |
| F11 Dashboards and reports | Reports (seven tabs) | Home › Company; summary strip on Company OKRs |
| F12 Notifications and digests | Inbox | Inbox › Settings; email, Slack, Teams |
| F13 Permissions and visibility | Share window; Settings › Organization › Users | Every side window |
| F14 History and audit | History tab in each side window | Reports › Compare; Strategy › History |
| F15 Integrations | Settings › Integrations; Settings › OKRs › Import | Slack and Teams |
| F16 Health metrics | Home › My team | Cycle › Session |
| F17 OKR library | Execution › Cycle › Library | Forms; Cycle › Session |
| F18 Discussion and recognition | Discussion tab in each side window | Inbox; Home › Me (Waiting on me) |
| Follow-up actions and asks | Follow-up › For me, All | Home › Me; Execution (Follow-up column) |

### Pages

| Page | Route | What it shows | Header actions |
| --- | --- | --- | --- |
| Home › Company | `/[org]/home?tab=company` | How the company is doing this week, in four answers. | Period picker |
| Home › My team | `/[org]/home?tab=team` | How my team is doing, what it owes and who has checked in. | Period picker · Start planning session |
| Home › Me | `/[org]/home?tab=me` | What I own and what waits on me; check in from here. | Period picker · Check in now (primary) |
| Strategy › Foundation | `/[org]/strategy?tab=foundation` | Why we exist, where we are going and the priorities the company objectives sit under. | Period picker · Edit foundation |
| Strategy › Company OKRs · Rows | `/[org]/strategy?tab=company` | The company's objectives by strategic priority, with the teams behind them. | Period picker · Start review · New objective (primary) · ⋯ (Export) |
| Strategy › Company OKRs · Map | `/[org]/strategy?tab=company&view=map` | The same page with the Map view in the content box. | Period picker · Start review · New objective (primary) · ⋯ (Export) |
| Strategy › Alignment | `/[org]/strategy?tab=alignment` | Which objectives serve which priority, which priority has no OKRs, and what is not linked. | Period picker |
| Strategy › Initiatives | `/[org]/strategy?tab=initiatives` | The work behind the key results: status, tasks, hours, next milestone and each person's load. | Period picker · New initiative (primary) |
| Strategy › History | `/[org]/strategy?tab=history` | How past periods ended. | Period picker |
| Execution | `/[org]/execution` | Every objective and key result, in the view that suits the task. | Period picker · Team picker · Share view · New objective (primary) · ⋯ (Export) |
| Execution · Columns view | `/[org]/execution?view=columns` | Drill from a chosen start down the hierarchy and add in place. | Same as Execution |
| Execution › Cycle › Planning | `/[org]/execution?tab=planning` | The next period's board: drafts go to review, are approved or sent back, and admins publish. | Period picker · Team picker · Publish approved (primary) |
| Execution › Cycle › Session | `/[org]/execution?tab=session` | A team's planning session: look back, ideas, vote, draft, confidence poll. | Period picker · Team picker · End session (primary) |
| Execution › Cycle › Close | `/[org]/execution?tab=close` | Each objective gets its final score, a decision and what we learned. | Period picker · Team picker · Publish close (primary) |
| Execution › Cycle › Library | `/[org]/execution?tab=library` | OKR templates by function and priority type. | Period picker · Team picker · New template (primary) |
| Execution › Cycle › Trash | `/[org]/execution?tab=trash` | Deleted objectives, kept for 30 days. | Period picker · Team picker |
| Follow-up › For me | `/[org]/follow-up?tab=mine` | My actions, asks to my teams and asks I sent; overdue first. | Period picker · Team picker · New action (primary) |
| Follow-up › All | `/[org]/follow-up?tab=all` | Everyone's actions and asks. | Period picker · Team picker · New action (primary) |
| Inbox | `/[org]/inbox?tab=list` | What needs me: check-ins, status changes, confidence drops and asks. | Mark all read |
| Inbox › Settings | `/[org]/inbox?tab=settings` | Which notifications reach me, and where. | Save (primary) |
| Reports › Overview | `/[org]/reports?tab=overview` | How the period is going, in numbers. | Period picker · Team picker · Save report · ⋯ (Export) |
| Reports › Teams | `/[org]/reports?tab=teams` | Each team's key results and check-ins by week. | Period picker · Team picker · Save report · ⋯ (Export) |
| Reports › Cycles | `/[org]/reports?tab=cycles` | Periods side by side. | Period picker · Team picker · Save report · ⋯ (Export) |
| Reports › Compare | `/[org]/reports?tab=compare` | Every key result on two dates and the edits in between; the dates are in the link. | Period picker · Team picker · Save report · ⋯ (Export) |
| Reports › Mid-cycle review | `/[org]/reports?tab=review` | Objectives against the expected pace, what needs attention and why. | Period picker · Team picker · Save report · ⋯ (Export) |
| Reports › Board pack | `/[org]/reports?tab=board` | Company OKRs laid out to print or save as PDF for the board. | Period picker · Print · Save as PDF (primary) |
| Reports › Saved | `/[org]/reports?tab=saved` | Reports kept for me or shared. | Period picker · Team picker |
| Settings › Organization › Structure | `/[org]/settings/organization?tab=structure` | The organisation's units and how they hang together. | Add unit (primary) |
| Settings › Organization › Departments | `/[org]/settings/organization?tab=departments` | Departments and their leads. | Add department (primary) |
| Settings › Organization › Teams | `/[org]/settings/organization?tab=teams` | Teams, their department and lead. | Add team (primary) |
| Settings › Organization › Users | `/[org]/settings/organization?tab=users` | People, their role and team; invite more. | Invite people (primary) |
| Settings › Organization › Periods | `/[org]/settings/organization?tab=periods` | The quarters OKRs run in; admins start the next one. | Start next period (primary) |
| Settings › OKRs › Cycle | `/[org]/settings/okrs?tab=cycle` | The weekly check-in day, the period length and the cycle calendar. | Save (primary) |
| Settings › OKRs › Import | `/[org]/settings/okrs?tab=import` | Bring OKRs in from a CSV file or another tool, as drafts in the planning period. | Import (primary) |
| Settings › Integrations | `/[org]/settings/integrations` | Connect Altely to other tools. | Add webhook (primary) |

### Shared components (reused, not rebuilt)

- **AppShell:** icon rail, top bar, one tab row.
- **PageHeader:** kicker with help, title, actions on one line (period picker, team picker, secondary buttons, one primary, ⋯); no description line and no chips.
- **SummaryStrip (optional):** one white box with 3–4 numbers. It replaces the navy overview box everywhere.
- **SignalCard (Home tabs only):** question, headline, one line and a link, with a 4 px status line on top.
- **PageToolbar:** section switch, search, filter, then the view switch and Display at the right.
- **ContentBox:** heading and count; no collapse button; view tools at the right of the header.
- **GroupSection:** a collapsible group inside a box, open by default.
- **SidePanel:** a 360 px right-hand box that can collapse.
- **DataTable** (outliner rows), **CardGrid**, **KanbanBoard**, **Timeline**, **ColumnBrowser**, **HeatMatrix**, **MapCanvas** (pointer and hand tools, zoom and fit, layers, minimap and drag and drop; see Map component under shared rules).
- Side window for item detail; buttons in one size (36 px); searchable dropdowns wherever there are more than three options.

## Page wireframes and specification

One wireframe and one short specification for every page and tab in the app's menu. Every page uses the same top stack, boxes and toolbar (see Page anatomy); the violet letters mark the regions: **S** summary, **T** toolbar, **C** content, **P** side panel. Each wireframe opens full size from its “Full size” link, and its “Canvas board” link names the matching board on the design canvas page “Altely · Page wireframes (spec v17)” ([open the canvas](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)).

**Source of truth.** This document, and the web page built from it, is what gets built. The design canvas is where screens are designed and explored. A board on the canvas becomes binding only when its wireframe and specification are copied into this document, with a changelog entry. When the two differ, this document wins. Each wireframe here and its canvas board share one name: `w-<page>` here, `PW-<page>` on the canvas.

### Page regions

#### Page regions: the same stack on every page

![Page regions: the same stack on every page](../../../public/specs/okr/pages/w-page-regions.png) — wireframe source: [wireframes/w-page-regions.html](wireframes/w-page-regions.html)

[Full size](https://altely.com/specs/okr/pages/w-page-regions.png) · Canvas board [PW-page-regions](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

### Home

#### Home › Company

![Home › Company](../../../public/specs/okr/pages/w-home-company.png) — wireframe source: [wireframes/w-home-company.html](wireframes/w-home-company.html)

[Full size](https://altely.com/specs/okr/pages/w-home-company.png) · Canvas board [PW-home-company](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | How the company is doing this week, in four answers. |
| Header | Period picker |
| Summary | Signal cards (4): Are we on track? · What needs me? · What moved? · What needs a look? |
| Toolbar | None (dashboard) |
| Content | Company confidence (bar chart, 8 weeks) · Teams table (people, confidence, progress) |
| Side panel | Key result health (donut + legend) |
| Components | SignalCard, ContentBox, BarChart, Donut, DataTable |

#### Home › My team

![Home › My team](../../../public/specs/okr/pages/w-home-team.png) — wireframe source: [wireframes/w-home-team.html](wireframes/w-home-team.html)

[Full size](https://altely.com/specs/okr/pages/w-home-team.png) · Canvas board [PW-home-team](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | How my team is doing, what it owes and who has checked in. |
| Header | Period picker · Start planning session |
| Summary | Signal cards (4) for the team |
| Toolbar | None (dashboard) |
| Content | Team key results table with progress, status and due check-in |
| Side panel | Check-ins this week (people and state) |
| Components | SignalCard, ContentBox, DataTable, PersonAvatar, StatusPill |

#### Home › Me

![Home › Me](../../../public/specs/okr/pages/w-home-me.png) — wireframe source: [wireframes/w-home-me.html](wireframes/w-home-me.html)

[Full size](https://altely.com/specs/okr/pages/w-home-me.png) · Canvas board [PW-home-me](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | What I own and what waits on me; check in from here. |
| Header | Period picker · Check in now (primary) |
| Summary | Signal cards (4) for me |
| Toolbar | None (dashboard) |
| Content | My key results with Check in buttons |
| Side panel | Waiting on me (asks to accept or decline) |
| Components | SignalCard, ContentBox, DataTable, Button |

### Strategy

#### Strategy › Foundation

![Strategy › Foundation](../../../public/specs/okr/pages/w-strategy-foundation.png) — wireframe source: [wireframes/w-strategy-foundation.html](wireframes/w-strategy-foundation.html)

[Full size](https://altely.com/specs/okr/pages/w-strategy-foundation.png) · Canvas board [PW-strategy-foundation](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Why we exist, where we are going and the priorities the company objectives sit under. |
| Header | Period picker · Edit foundation |
| Summary | None |
| Toolbar | None (reading page) |
| Content | Purpose and vision · Strategic priorities (4 cards with objectives, key results and progress) |
| Side panel | Values |
| Components | ContentBox, PriorityCard, ProgressBar |

#### Strategy › Company OKRs · Rows

![Strategy › Company OKRs · Rows](../../../public/specs/okr/pages/w-strategy-company-rows.png) — wireframe source: [wireframes/w-strategy-company-rows.html](wireframes/w-strategy-company-rows.html)

[Full size](https://altely.com/specs/okr/pages/w-strategy-company-rows.png) · Canvas board [PW-strategy-company-rows](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | The company's objectives by strategic priority, with the teams behind them. |
| Header | Period picker · Start review · New objective (primary) · ⋯ (Export) |
| Summary | Summary strip: progress vs expected · on track/at risk/off track · average confidence · checked in this week |
| Toolbar | Search · Filter · view switch Rows / Map · Display (group by priority, team, owner; fields) |
| Content | Rows: one box “Company OKRs” with a collapsible section per priority. Map: the same box with the MapCanvas; map tools in the box header |
| Side panel | None |
| Components | SummaryStrip, PageToolbar, ViewSwitch, ContentBox, GroupSection, DataTable, MapCanvas |

#### Strategy › Company OKRs · Map

![Strategy › Company OKRs · Map](../../../public/specs/okr/pages/w-strategy-company-map.png) — wireframe source: [wireframes/w-strategy-company-map.html](wireframes/w-strategy-company-map.html)

[Full size](https://altely.com/specs/okr/pages/w-strategy-company-map.png) · Canvas board [PW-strategy-company-map](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | The company's objectives by strategic priority, with the teams behind them. |
| Header | Period picker · Start review · New objective (primary) · ⋯ (Export) |
| Summary | Summary strip: progress vs expected · on track/at risk/off track · average confidence · checked in this week |
| Toolbar | Search · Filter · view switch Rows / Map · Display (group by priority, team, owner; fields) |
| Content | Same page as Rows: only the content box body changes to the MapCanvas. Map tools (pointer, hand, zoom, fit, layers, minimap) sit in the box header; the gap notice sits inside the box. |
| Side panel | None |
| Components | SummaryStrip, PageToolbar, ViewSwitch, ContentBox, MapCanvas |

#### Strategy › Alignment

![Strategy › Alignment](../../../public/specs/okr/pages/w-strategy-alignment.png) — wireframe source: [wireframes/w-strategy-alignment.html](wireframes/w-strategy-alignment.html)

[Full size](https://altely.com/specs/okr/pages/w-strategy-alignment.png) · Canvas board [PW-strategy-alignment](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Which objectives serve which priority, which priority has no OKRs, and what is not linked. |
| Header | Period picker |
| Summary | None |
| Toolbar | Search · Filter · view switch Matrix / Tree · Display |
| Content | Units × priorities matrix (count of objectives per cell) |
| Side panel | Not linked (objectives without a priority) |
| Components | PageToolbar, ContentBox, HeatMatrix, TreeView |

#### Strategy › Initiatives

![Strategy › Initiatives](../../../public/specs/okr/pages/w-strategy-initiatives.png) — wireframe source: [wireframes/w-strategy-initiatives.html](wireframes/w-strategy-initiatives.html)

[Full size](https://altely.com/specs/okr/pages/w-strategy-initiatives.png) · Canvas board [PW-strategy-initiatives](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | The work behind the key results: status, tasks, hours, next milestone and each person's load. |
| Header | Period picker · New initiative (primary) |
| Summary | None |
| Toolbar | Search · Filter · view switch Table / Kanban / Workload · Display |
| Content | Initiatives table grouped by priority |
| Side panel | None |
| Components | PageToolbar, ContentBox, GroupSection, DataTable |

#### Strategy › History

![Strategy › History](../../../public/specs/okr/pages/w-strategy-history.png) — wireframe source: [wireframes/w-strategy-history.html](wireframes/w-strategy-history.html)

[Full size](https://altely.com/specs/okr/pages/w-strategy-history.png) · Canvas board [PW-strategy-history](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | How past periods ended. |
| Header | Period picker |
| Summary | None |
| Toolbar | Search only |
| Content | Past periods table (objectives, average score, done/carried/dropped, check-in rate) |
| Side panel | None |
| Components | PageToolbar, ContentBox, DataTable |

### Execution

#### Execution

![Execution](../../../public/specs/okr/pages/w-execution.png) — wireframe source: [wireframes/w-execution.html](wireframes/w-execution.html)

[Full size](https://altely.com/specs/okr/pages/w-execution.png) · Canvas board [PW-execution](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Every objective and key result, in the view that suits the task. |
| Header | Period picker · Team picker · Share view · New objective (primary) · ⋯ (Export) |
| Summary | None |
| Toolbar | Search · Filter · view switch Table / Cards / Kanban / Timeline / Columns / Heat map / Map · Display |
| Content | One box “All OKRs”; Table groups by priority (Display). Selecting rows shows the selection bar with Bulk edit. |
| Side panel | None |
| Components | PageToolbar, ViewSwitch, ContentBox, GroupSection, DataTable, CardGrid, KanbanBoard, Timeline, ColumnBrowser, HeatMatrix, MapCanvas |

#### Execution · Columns view

![Execution · Columns view](../../../public/specs/okr/pages/w-execution-columns.png) — wireframe source: [wireframes/w-execution-columns.html](wireframes/w-execution-columns.html)

[Full size](https://altely.com/specs/okr/pages/w-execution-columns.png) · Canvas board [PW-execution-columns](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Drill from a chosen start down the hierarchy and add in place. |
| Header | Same as Execution |
| Summary | None |
| Toolbar | Same toolbar, Columns active; “Start with” (priority, department, objective, key result, initiative, owner) sits in the content box header |
| Content | ColumnBrowser inside the same “All OKRs” box: Departments → Objectives → Key results → Initiatives → Tasks; the selected item's links show under the columns |
| Side panel | None |
| Components | ColumnBrowser, ContentBox, StatusDot, PersonAvatar, InlineAdd |

#### Execution › Cycle › Planning

![Execution › Cycle › Planning](../../../public/specs/okr/pages/w-cycle-planning.png) — wireframe source: [wireframes/w-cycle-planning.html](wireframes/w-cycle-planning.html)

[Full size](https://altely.com/specs/okr/pages/w-cycle-planning.png) · Canvas board [PW-cycle-planning](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | The next period's board: drafts go to review, are approved or sent back, and admins publish. |
| Header | Period picker · Team picker · Publish approved (primary) |
| Summary | None |
| Toolbar | Section switch Planning / Session / Close / Library / Trash (left) · Search · Filter |
| Content | Board with columns Draft · In review · Approved · Published; one card per team objective |
| Side panel | None |
| Components | PageToolbar (section switch), ContentBox, KanbanBoard |

#### Execution › Cycle › Session

![Execution › Cycle › Session](../../../public/specs/okr/pages/w-cycle-session.png) — wireframe source: [wireframes/w-cycle-session.html](wireframes/w-cycle-session.html)

[Full size](https://altely.com/specs/okr/pages/w-cycle-session.png) · Canvas board [PW-cycle-session](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | A team's planning session: look back, ideas, vote, draft, confidence poll. |
| Header | Period picker · Team picker · End session (primary) |
| Summary | None |
| Toolbar | Section switch Planning / Session / Close / Library / Trash (left) · Search |
| Content | Session steps and the ideas board with dot votes (3 each) |
| Side panel | Participants (votes left) |
| Components | PageToolbar (section switch), ContentBox, Stepper, IdeaCard |

#### Execution › Cycle › Close

![Execution › Cycle › Close](../../../public/specs/okr/pages/w-cycle-close.png) — wireframe source: [wireframes/w-cycle-close.html](wireframes/w-cycle-close.html)

[Full size](https://altely.com/specs/okr/pages/w-cycle-close.png) · Canvas board [PW-cycle-close](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Each objective gets its final score, a decision and what we learned. |
| Header | Period picker · Team picker · Publish close (primary) |
| Summary | None |
| Toolbar | Section switch Planning / Session / Close / Library / Trash (left) · Search · Filter |
| Content | Close table: objective, final score, decision (Done · Carry over · Drop), what we learned |
| Side panel | None |
| Components | PageToolbar (section switch), ContentBox, DataTable |

#### Execution › Cycle › Library

![Execution › Cycle › Library](../../../public/specs/okr/pages/w-cycle-library.png) — wireframe source: [wireframes/w-cycle-library.html](wireframes/w-cycle-library.html)

[Full size](https://altely.com/specs/okr/pages/w-cycle-library.png) · Canvas board [PW-cycle-library](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | OKR templates by function and priority type. |
| Header | Period picker · Team picker · New template (primary) |
| Summary | None |
| Toolbar | Section switch Planning / Session / Close / Library / Trash (left) · Search · Filter · view switch Cards / Table · Display |
| Content | Template cards (function, name, key results, use count) |
| Side panel | None |
| Components | PageToolbar (section switch, view switch), ContentBox, CardGrid |

#### Execution › Cycle › Trash

![Execution › Cycle › Trash](../../../public/specs/okr/pages/w-cycle-trash.png) — wireframe source: [wireframes/w-cycle-trash.html](wireframes/w-cycle-trash.html)

[Full size](https://altely.com/specs/okr/pages/w-cycle-trash.png) · Canvas board [PW-cycle-trash](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Deleted objectives, kept for 30 days. |
| Header | Period picker · Team picker |
| Summary | None |
| Toolbar | Section switch Planning / Session / Close / Library / Trash (left) · Search · Filter |
| Content | Deleted objectives with who, when, days left and Restore |
| Side panel | None |
| Components | PageToolbar (section switch), ContentBox, DataTable |

### Follow-up

#### Follow-up › For me

![Follow-up › For me](../../../public/specs/okr/pages/w-follow-me.png) — wireframe source: [wireframes/w-follow-me.html](wireframes/w-follow-me.html)

[Full size](https://altely.com/specs/okr/pages/w-follow-me.png) · Canvas board [PW-follow-me](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | My actions, asks to my teams and asks I sent; overdue first. |
| Header | Period picker · Team picker · New action (primary) |
| Summary | None |
| Toolbar | Search · Filter · view switch Table / Kanban · Display (group by) |
| Content | One box “Actions and asks”, grouped: My actions · Asks to my teams · Asks I sent |
| Side panel | None |
| Components | PageToolbar, ContentBox, GroupSection, DataTable, StatusPill |

#### Follow-up › All

![Follow-up › All](../../../public/specs/okr/pages/w-follow-all.png) — wireframe source: [wireframes/w-follow-all.html](wireframes/w-follow-all.html)

[Full size](https://altely.com/specs/okr/pages/w-follow-all.png) · Canvas board [PW-follow-all](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Everyone's actions and asks. |
| Header | Period picker · Team picker · New action (primary) |
| Summary | None |
| Toolbar | Search · Filter · view switch Table / Kanban · Display (group by) |
| Content | The same box grouped by team |
| Side panel | None |
| Components | PageToolbar, ContentBox, GroupSection, DataTable, StatusPill |

### Inbox

#### Inbox

![Inbox](../../../public/specs/okr/pages/w-inbox.png) — wireframe source: [wireframes/w-inbox.html](wireframes/w-inbox.html)

[Full size](https://altely.com/specs/okr/pages/w-inbox.png) · Canvas board [PW-inbox](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | What needs me: check-ins, status changes, confidence drops and asks. |
| Header | Mark all read |
| Summary | None |
| Toolbar | Search · Filter (unread, type) |
| Content | Notifications grouped by day; unread in bold with a dot |
| Side panel | None |
| Components | PageToolbar, ContentBox, GroupSection, NotificationRow |

#### Inbox › Settings

![Inbox › Settings](../../../public/specs/okr/pages/w-inbox-settings.png) — wireframe source: [wireframes/w-inbox-settings.html](wireframes/w-inbox-settings.html)

[Full size](https://altely.com/specs/okr/pages/w-inbox-settings.png) · Canvas board [PW-inbox-settings](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Which notifications reach me, and where. |
| Header | Save (primary) |
| Summary | None |
| Toolbar | None (form page) |
| Content | Trigger × channel table with toggles (in app, email, Slack); asks to me are always on |
| Side panel | None |
| Components | ContentBox, Toggle |

### Reports

#### Reports › Overview

![Reports › Overview](../../../public/specs/okr/pages/w-reports-overview.png) — wireframe source: [wireframes/w-reports-overview.html](wireframes/w-reports-overview.html)

[Full size](https://altely.com/specs/okr/pages/w-reports-overview.png) · Canvas board [PW-reports-overview](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | How the period is going, in numbers. |
| Header | Period picker · Team picker · Save report · ⋯ (Export) |
| Summary | Summary strip (same four numbers as Company OKRs) |
| Toolbar | Search · Filter (team) · Display |
| Content | Progress against expected (line) · Key result health by week (stacked bars) · By strategic priority (table) |
| Side panel | None |
| Components | SummaryStrip, PageToolbar, ContentBox, LineChart, StackedBars, DataTable |

#### Reports › Teams

![Reports › Teams](../../../public/specs/okr/pages/w-reports-teams.png) — wireframe source: [wireframes/w-reports-teams.html](wireframes/w-reports-teams.html)

[Full size](https://altely.com/specs/okr/pages/w-reports-teams.png) · Canvas board [PW-reports-teams](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Each team's key results and check-ins by week. |
| Header | Period picker · Team picker · Save report · ⋯ (Export) |
| Summary | None |
| Toolbar | Search · Filter (team) · Display |
| Content | Heat map: teams × weeks (share of key results checked in) |
| Side panel | None |
| Components | PageToolbar, ContentBox, HeatMatrix |

#### Reports › Cycles

![Reports › Cycles](../../../public/specs/okr/pages/w-reports-cycles.png) — wireframe source: [wireframes/w-reports-cycles.html](wireframes/w-reports-cycles.html)

[Full size](https://altely.com/specs/okr/pages/w-reports-cycles.png) · Canvas board [PW-reports-cycles](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Periods side by side. |
| Header | Period picker · Team picker · Save report · ⋯ (Export) |
| Summary | None |
| Toolbar | Search · Filter · Display |
| Content | Average score by period (bars) and the periods table |
| Side panel | None |
| Components | PageToolbar, ContentBox, BarChart, DataTable |

#### Reports › Compare

![Reports › Compare](../../../public/specs/okr/pages/w-reports-compare.png) — wireframe source: [wireframes/w-reports-compare.html](wireframes/w-reports-compare.html)

[Full size](https://altely.com/specs/okr/pages/w-reports-compare.png) · Canvas board [PW-reports-compare](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Every key result on two dates and the edits in between; the dates are in the link. |
| Header | Period picker · Team picker · Save report · ⋯ (Export) |
| Summary | None |
| Toolbar | Search · Filter · From and To date pickers |
| Content | Table: value on each date, change, status, edits |
| Side panel | None |
| Components | PageToolbar, ContentBox, DataTable |

#### Reports › Mid-cycle review

![Reports › Mid-cycle review](../../../public/specs/okr/pages/w-reports-review.png) — wireframe source: [wireframes/w-reports-review.html](wireframes/w-reports-review.html)

[Full size](https://altely.com/specs/okr/pages/w-reports-review.png) · Canvas board [PW-reports-review](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Objectives against the expected pace, what needs attention and why. |
| Header | Period picker · Team picker · Save report · ⋯ (Export) |
| Summary | Summary strip: pace, need attention, confidence, change requests |
| Toolbar | Search · Filter · Display |
| Content | Objectives against expected pace (bars with expected marker) |
| Side panel | Needs attention (key results and why) |
| Components | SummaryStrip, PageToolbar, ContentBox, PaceBar |

#### Reports › Board pack

![Reports › Board pack](../../../public/specs/okr/pages/w-reports-board.png) — wireframe source: [wireframes/w-reports-board.html](wireframes/w-reports-board.html)

[Full size](https://altely.com/specs/okr/pages/w-reports-board.png) · Canvas board [PW-reports-board](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Company OKRs laid out to print or save as PDF for the board. |
| Header | Period picker · Print · Save as PDF (primary) |
| Summary | None |
| Toolbar | None |
| Content | A4 preview of the board pack |
| Side panel | None |
| Components | ContentBox, PrintPreview |

#### Reports › Saved

![Reports › Saved](../../../public/specs/okr/pages/w-reports-saved.png) — wireframe source: [wireframes/w-reports-saved.html](wireframes/w-reports-saved.html)

[Full size](https://altely.com/specs/okr/pages/w-reports-saved.png) · Canvas board [PW-reports-saved](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Reports kept for me or shared. |
| Header | Period picker · Team picker |
| Summary | None |
| Toolbar | Search · Filter |
| Content | Saved reports table |
| Side panel | None |
| Components | PageToolbar, ContentBox, DataTable |

### Settings

#### Settings › Organization › Structure

![Settings › Organization › Structure](../../../public/specs/okr/pages/w-settings-structure.png) — wireframe source: [wireframes/w-settings-structure.html](wireframes/w-settings-structure.html)

[Full size](https://altely.com/specs/okr/pages/w-settings-structure.png) · Canvas board [PW-settings-structure](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | The organisation's units and how they hang together. |
| Header | Add unit (primary) |
| Summary | None |
| Toolbar | Section switch Structure / Departments / Teams / Users / Periods (left) · Search · Filter |
| Content | Org chart of units with people counts |
| Side panel | None |
| Components | PageToolbar (section switch), ContentBox, OrgChart |

#### Settings › Organization › Departments

![Settings › Organization › Departments](../../../public/specs/okr/pages/w-settings-departments.png) — wireframe source: [wireframes/w-settings-departments.html](wireframes/w-settings-departments.html)

[Full size](https://altely.com/specs/okr/pages/w-settings-departments.png) · Canvas board [PW-settings-departments](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Departments and their leads. |
| Header | Add department (primary) |
| Summary | None |
| Toolbar | Section switch Structure / Departments / Teams / Users / Periods (left) · Search · Filter |
| Content | Departments table |
| Side panel | None |
| Components | PageToolbar (section switch), ContentBox, DataTable |

#### Settings › Organization › Teams

![Settings › Organization › Teams](../../../public/specs/okr/pages/w-settings-teams.png) — wireframe source: [wireframes/w-settings-teams.html](wireframes/w-settings-teams.html)

[Full size](https://altely.com/specs/okr/pages/w-settings-teams.png) · Canvas board [PW-settings-teams](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Teams, their department and lead. |
| Header | Add team (primary) |
| Summary | None |
| Toolbar | Section switch Structure / Departments / Teams / Users / Periods (left) · Search · Filter |
| Content | Teams table |
| Side panel | None |
| Components | PageToolbar (section switch), ContentBox, DataTable |

#### Settings › Organization › Users

![Settings › Organization › Users](../../../public/specs/okr/pages/w-settings-users.png) — wireframe source: [wireframes/w-settings-users.html](wireframes/w-settings-users.html)

[Full size](https://altely.com/specs/okr/pages/w-settings-users.png) · Canvas board [PW-settings-users](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | People, their role and team; invite more. |
| Header | Invite people (primary) |
| Summary | None |
| Toolbar | Section switch Structure / Departments / Teams / Users / Periods (left) · Search · Filter |
| Content | Users table with role and state |
| Side panel | None |
| Components | PageToolbar (section switch), ContentBox, DataTable |

#### Settings › Organization › Periods

![Settings › Organization › Periods](../../../public/specs/okr/pages/w-settings-periods.png) — wireframe source: [wireframes/w-settings-periods.html](wireframes/w-settings-periods.html)

[Full size](https://altely.com/specs/okr/pages/w-settings-periods.png) · Canvas board [PW-settings-periods](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | The quarters OKRs run in; admins start the next one. |
| Header | Start next period (primary) |
| Summary | None |
| Toolbar | Section switch Structure / Departments / Teams / Users / Periods (left) · Search · Filter |
| Content | Periods table with state |
| Side panel | None |
| Components | PageToolbar (section switch), ContentBox, DataTable |

#### Settings › OKRs › Cycle

![Settings › OKRs › Cycle](../../../public/specs/okr/pages/w-settings-okrs-cycle.png) — wireframe source: [wireframes/w-settings-okrs-cycle.html](wireframes/w-settings-okrs-cycle.html)

[Full size](https://altely.com/specs/okr/pages/w-settings-okrs-cycle.png) · Canvas board [PW-settings-okrs-cycle](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | The weekly check-in day, the period length and the cycle calendar. |
| Header | Save (primary) |
| Summary | None |
| Toolbar | Section switch Cycle / Import (left) · Search |
| Content | Rhythm form · Cycle calendar (13 weeks) |
| Side panel | None |
| Components | PageToolbar (section switch), ContentBox, Field |

#### Settings › OKRs › Import

![Settings › OKRs › Import](../../../public/specs/okr/pages/w-settings-okrs-import.png) — wireframe source: [wireframes/w-settings-okrs-import.html](wireframes/w-settings-okrs-import.html)

[Full size](https://altely.com/specs/okr/pages/w-settings-okrs-import.png) · Canvas board [PW-settings-okrs-import](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Bring OKRs in from a CSV file or another tool, as drafts in the planning period. |
| Header | Import (primary) |
| Summary | None |
| Toolbar | Section switch Cycle / Import (left) · Search |
| Content | Upload area · column mapping table · row errors |
| Side panel | None |
| Components | PageToolbar (section switch), ContentBox, Field |

#### Settings › Integrations

![Settings › Integrations](../../../public/specs/okr/pages/w-settings-integrations.png) — wireframe source: [wireframes/w-settings-integrations.html](wireframes/w-settings-integrations.html)

[Full size](https://altely.com/specs/okr/pages/w-settings-integrations.png) · Canvas board [PW-settings-integrations](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Connect Altely to other tools. |
| Header | Add webhook (primary) |
| Summary | None |
| Toolbar | None |
| Content | Webhooks box · API keys box (side by side) |
| Side panel | None |
| Components | ContentBox, Toggle, Button |

### Side windows, forms and views

These screens open over, or switch the content box of, a page above. Side windows are 600 px and float 12 px from the edges; modals are 600 px and centred; both sit over a dimmed page that keeps its rail, top bar and tabs. A view switch changes only the content box.

#### Objective side window

![Objective side window](../../../public/specs/okr/pages/w-side-objective.png) — wireframe source: [wireframes/w-side-objective.html](wireframes/w-side-objective.html)

[Full size](https://altely.com/specs/okr/pages/w-side-objective.png) · Canvas board [PW-side-objective](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | One objective with its supports chain, key results, people and activity. |
| Header | Side window header: context line, title, status; previous, next, expand and close buttons |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | Tabs Overview · Key results · Initiatives · Check-ins · History · Discussion; Overview shows the supports chain, key results with progress and who is viewing |
| Side panel | This is the side window: 600 px, floating 12 px from the edges, radius 16, over a dimmed page |
| Components | SideWindow, StatusPill, ProgressBar, PersonAvatar, Tabs |

#### Key result side window

![Key result side window](../../../public/specs/okr/pages/w-side-kr.png) — wireframe source: [wireframes/w-side-kr.html](wireframes/w-side-kr.html)

[Full size](https://altely.com/specs/okr/pages/w-side-kr.png) · Canvas board [PW-side-kr](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | One key result: progress against the expected line, confidence, latest check-in and linked work. |
| Header | Side window header: context line, title, status; previous, next, expand and close buttons |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | Progress chart with the expected line; value now and target; confidence history; latest check-in; linked initiatives |
| Side panel | This is the side window: 600 px, floating 12 px from the edges, radius 16, over a dimmed page |
| Components | SideWindow, LineChart, ConfidenceBars, CheckInCard, LinkedWork |

#### Key result side window · History tab

![Key result side window · History tab](../../../public/specs/okr/pages/w-side-history.png) — wireframe source: [wireframes/w-side-history.html](wireframes/w-side-history.html)

[Full size](https://altely.com/specs/okr/pages/w-side-history.png) · Canvas board [PW-side-history](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Every change to the key result: who, when, before and after. |
| Header | Side window header: context line, title, status; previous, next, expand and close buttons |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | History timeline grouped by day: value changes, status changes, target edits (with approver), owner changes |
| Side panel | This is the side window: 600 px, floating 12 px from the edges, radius 16, over a dimmed page |
| Components | SideWindow, HistoryTimeline |

#### Key result side window · Discussion tab

![Key result side window · Discussion tab](../../../public/specs/okr/pages/w-form-discussion.png) — wireframe source: [wireframes/w-form-discussion.html](wireframes/w-form-discussion.html)

[Full size](https://altely.com/specs/okr/pages/w-form-discussion.png) · Canvas board [PW-form-discussion](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Talk about the key result where it lives: threads, mentions and suggested edits. |
| Header | Side window header: context line, title, status; previous, next, expand and close buttons |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | Thread with a mention, a suggested target edit to accept or reject, and the reply box |
| Side panel | This is the side window: 600 px, floating 12 px from the edges, radius 16, over a dimmed page |
| Components | SideWindow, CommentThread, SuggestedEdit, Mention |

#### Form: New objective

![Form: New objective](../../../public/specs/okr/pages/w-form-objective.png) — wireframe source: [wireframes/w-form-objective.html](wireframes/w-form-objective.html)

[Full size](https://altely.com/specs/okr/pages/w-form-objective.png) · Canvas board [PW-form-objective](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Write an objective and link it to what it supports. |
| Header | Form header: context line and title; close button |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | Title, description, owner, team, supports (priority or company objective), period, visibility; live quality score |
| Side panel | The form opens in the side window (600 px) or, for short confirmations, a 600 px modal |
| Components | SideWindow, Field, QualityScore |

#### Form: New key result

![Form: New key result](../../../public/specs/okr/pages/w-form-kr.png) — wireframe source: [wireframes/w-form-kr.html](wireframes/w-form-kr.html)

[Full size](https://altely.com/specs/okr/pages/w-form-kr.png) · Canvas board [PW-form-kr](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Add a measurable key result with a preview of how it will be tracked. |
| Header | Form header: context line and title; close button |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | Title, metric type, direction, baseline, target, unit, owner, check-in cadence, linked work; live progress preview |
| Side panel | The form opens in the side window (600 px) or, for short confirmations, a 600 px modal |
| Components | SideWindow, Field, SegmentedControl, ProgressPreview |

#### Form: Weekly check-in

![Form: Weekly check-in](../../../public/specs/okr/pages/w-form-checkin.png) — wireframe source: [wireframes/w-form-checkin.html](wireframes/w-form-checkin.html)

[Full size](https://altely.com/specs/okr/pages/w-form-checkin.png) · Canvas board [PW-form-checkin](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Check in on every key result due this week in one form. |
| Header | Form header: context line and title; close button |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | One row per due key result: new value, confidence 1–10, status preview and a note; skip with a reason |
| Side panel | The form opens in the side window (600 px) or, for short confirmations, a 600 px modal |
| Components | SideWindow, Field, ConfidenceScale, StatusPill |

#### Form: Status override

![Form: Status override](../../../public/specs/okr/pages/w-form-override.png) — wireframe source: [wireframes/w-form-override.html](wireframes/w-form-override.html)

[Full size](https://altely.com/specs/okr/pages/w-form-override.png) · Canvas board [PW-form-override](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Set a status by hand when the computed one is wrong, with a reason. |
| Header | Form header: context line and title; close button |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | Modal: computed status, new status, required reason, how long the override lasts |
| Side panel | The form opens in the side window (600 px) or, for short confirmations, a 600 px modal |
| Components | Modal, Field, StatusPill |

#### Form: Target change request

![Form: Target change request](../../../public/specs/okr/pages/w-form-change.png) — wireframe source: [wireframes/w-form-change.html](wireframes/w-form-change.html)

[Full size](https://altely.com/specs/okr/pages/w-form-change.png) · Canvas board [PW-form-change](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Ask to change the target of a committed key result; an approver decides. |
| Header | Form header: context line and title; close button |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | Modal: current target, new target, reason, approver; the change is logged in History |
| Side panel | The form opens in the side window (600 px) or, for short confirmations, a 600 px modal |
| Components | Modal, Field, PersonPicker |

#### Form: Help request to another team

![Form: Help request to another team](../../../public/specs/okr/pages/w-form-dependency.png) — wireframe source: [wireframes/w-form-dependency.html](wireframes/w-form-dependency.html)

[Full size](https://altely.com/specs/okr/pages/w-form-dependency.png) · Canvas board [PW-form-dependency](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Ask another team for something a key result depends on; they accept or decline. |
| Header | Form header: context line and title; close button |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | Side window: team, what is needed, by when, linked key result; the receiving team sees it in Follow-up › For me |
| Side panel | The form opens in the side window (600 px) or, for short confirmations, a 600 px modal |
| Components | SideWindow, Field, TeamPicker |

#### Form: Share

![Form: Share](../../../public/specs/okr/pages/w-form-share.png) — wireframe source: [wireframes/w-form-share.html](wireframes/w-form-share.html)

[Full size](https://altely.com/specs/okr/pages/w-form-share.png) · Canvas board [PW-form-share](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Share an objective with people, teams or a channel, or by link. |
| Header | Form header: context line and title; close button |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | Modal: add people or teams, list with access level, Slack channel, link with viewer permissions |
| Side panel | The form opens in the side window (600 px) or, for short confirmations, a 600 px modal |
| Components | Modal, PersonPicker, Toggle |

#### Execution · Cards view

![Execution · Cards view](../../../public/specs/okr/pages/w-exec-cards.png) — wireframe source: [wireframes/w-exec-cards.html](wireframes/w-exec-cards.html)

[Full size](https://altely.com/specs/okr/pages/w-exec-cards.png) · Canvas board [PW-exec-cards](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Execution in the Cards view. |
| Header | Same as Execution |
| Summary | None |
| Toolbar | Same toolbar; Cards active in the view switch |
| Content | Inside the same “All OKRs” box: one card per objective, grouped by priority, with progress, status and key result count |
| Side panel | None |
| Components | CardGrid, GroupSection, ContentBox |

#### Execution · Kanban view

![Execution · Kanban view](../../../public/specs/okr/pages/w-exec-kanban.png) — wireframe source: [wireframes/w-exec-kanban.html](wireframes/w-exec-kanban.html)

[Full size](https://altely.com/specs/okr/pages/w-exec-kanban.png) · Canvas board [PW-exec-kanban](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Execution in the Kanban view. |
| Header | Same as Execution |
| Summary | None |
| Toolbar | Same toolbar; Kanban active in the view switch |
| Content | Inside the same box: columns by status (Not started, On track, At risk, Off track, Done); drag a card to override its status (asks for a reason) |
| Side panel | None |
| Components | KanbanBoard, ContentBox |

#### Execution · Timeline view

![Execution · Timeline view](../../../public/specs/okr/pages/w-exec-timeline.png) — wireframe source: [wireframes/w-exec-timeline.html](wireframes/w-exec-timeline.html)

[Full size](https://altely.com/specs/okr/pages/w-exec-timeline.png) · Canvas board [PW-exec-timeline](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Execution in the Timeline view. |
| Header | Same as Execution |
| Summary | None |
| Toolbar | Same toolbar; Timeline active in the view switch |
| Content | Inside the same box: objectives as bars across the period's 13 weeks, with today and the mid-cycle review marked |
| Side panel | None |
| Components | Timeline, ContentBox |

#### Execution · empty, loading and error states

![Execution · empty, loading and error states](../../../public/specs/okr/pages/w-exec-states.png) — wireframe source: [wireframes/w-exec-states.html](wireframes/w-exec-states.html)

[Full size](https://altely.com/specs/okr/pages/w-exec-states.png) · Canvas board [PW-exec-states](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | What the content box shows when there is nothing yet, while loading and when loading fails. |
| Header | Same as Execution |
| Summary | None |
| Toolbar | Same toolbar; it stays usable in all three states |
| Content | The body of the “All OKRs” box in three states: empty (first objective button and template link), loading (skeleton rows), error (message and Try again) |
| Side panel | None |
| Components | ContentBox, EmptyState, Skeleton, ErrorState |

#### Home › My team · Team check-in mode

![Home › My team · Team check-in mode](../../../public/specs/okr/pages/w-team-checkin.png) — wireframe source: [wireframes/w-team-checkin.html](wireframes/w-team-checkin.html)

[Full size](https://altely.com/specs/okr/pages/w-team-checkin.png) · Canvas board [PW-team-checkin](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Run the weekly team meeting from Altely, one key result at a time. |
| Header | Period picker · End check-in (primary) |
| Summary | None |
| Toolbar | Step through key results: previous, 2 of 4, next |
| Content | The current key result large: value, status, confidence by person, latest note, decision and follow-up input |
| Side panel | Agenda: all key results with their state |
| Components | ContentBox, ConfidenceBars, SidePanel, FollowUpInput |

#### Strategy › Initiatives · Workload view

![Strategy › Initiatives · Workload view](../../../public/specs/okr/pages/w-init-workload.png) — wireframe source: [wireframes/w-init-workload.html](wireframes/w-init-workload.html)

[Full size](https://altely.com/specs/okr/pages/w-init-workload.png) · Canvas board [PW-init-workload](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Planned hours per person against their capacity, week by week. |
| Header | Period picker · New initiative (primary) |
| Summary | None |
| Toolbar | Search · Filter · view switch Table / Kanban / Workload (Workload active) · Display |
| Content | One row per person: weekly bars of planned hours against capacity; over capacity in red |
| Side panel | None |
| Components | PageToolbar, ContentBox, WorkloadBars |

## Visual style

The OKR feature uses the existing Altely system unchanged: navy on light grey, Source Sans 3, 8 px controls and 12 px boxes. All values below come from `app/tokens.css` and `components/betelos` in the repo; nothing new is introduced. The wireframes in this spec are drawn at about 80% of the real type size so whole pages fit.

*(figure: Altely style sheet for the OKR feature — see the web page)*

### Logo and brand colour

The logo is the **peak mark**: an A drawn as a summit in one round-ended line, with a dot inside for the target. On light backgrounds and in the white rail tile the line is navy (#0000a0) and the dot accent hover (#1a1ab8); on navy the line is white and the dot sky (#a9cbf2). The wordmark sets **Altely** in Source Sans 3 Bold beside the mark. Colours are unchanged from the app tokens.

*(figure: Altely logo and colour board — see the web page)*

### Colour tokens

| Token | Value | Used for |
| --- | --- | --- |
| `--accent` | #0000a0 | Icon rail, primary buttons, active tab text, active view, links, progress fill |
| `--accent-hover` | #1a1ab8 | Hover on rail icons and primary buttons |
| `--selected` | #e5e8ff | Active rail item, focus ring, selected rows, outline-button hover |
| `--page` | #f4f6fb | App background behind content boxes |
| `--surface` | #ffffff | Content boxes, top bar, side panel, modal |
| `--soft` | #edeff4 | Sub-tab track, skeletons, hover on icon buttons |
| `--fg` / `--fg-2` / `--fg-muted` | #14142b / #2e2e45 / #46465a | Text, secondary text, labels and table headers |
| `--line` / `--line-subtle` / `--line-input` | #e3e5ec / #edeff4 / #bfc3d1 | Box borders, row dividers, input borders |
| `--on-accent-soft` | #d6dbff | Labels inside the navy overview box |
| `--danger` | #dc2645 | Delete buttons, alert badges on the rail |
| `--scrim` | rgb(11 16 53 / 0.45) | Behind drawers and modals |

### Status, units and charts

| Element | Tokens | Rule |
| --- | --- | --- |
| Status pill | `--st-on/risk/off/done/ns` (bg, text, dot) | Rounded-full pill, 8 px dot + semibold word; never colour alone |
| On track / At risk / Off track | #e3f5ec·#0e5e39 / #fff3dc·#8a4b07 / #fde7ea·#9f1d33 | Same words and colours in lists, drawers, reports and digests |
| Status on the navy box | `--ov-ok` #86efac, `--ov-warn` #facc15, `--ov-off` #f59e9e | Dots inside the overview box |
| Unit tag | `--unit-company/department/team` | Uppercase 12 px 800 tag: amber company, navy department, green team |
| Progress bar | `--track` + `--accent` | 6 px, fully rounded |
| Charts | `--chart-bar` #a9cbf2, `--chart-bar-now` #0000a0, `--chart-ideal` #94a3b8, `--chart-axis` #e3e5ec | Expected line dashed in ideal grey; the current period in navy |

### Type

| Style | Size / line | Weight | Used for |
| --- | --- | --- | --- |
| 2xl | 40 / 48 | 700 | Hero numbers |
| xl | 28 / 36 | 700 | Page title (PageHeader), overview numbers |
| lg | 20 / 28 | 700 | Side panel and modal titles |
| base | 16 / 24 | 400 | Body, inputs |
| sm | 14 / 20 | 400–700 | Tables, buttons, labels, page tabs (700, uppercase, letter-spaced) |
| xs kicker | 12 / 16 | 800, uppercase | Kicker above titles, in blue #1F3FD1 (organisation · cycle · week) |

Font: Source Sans 3 (variable). English only, desktop only, minimum width 1280 px.

### Shape, spacing and depth

| Token | Value | Used for |
| --- | --- | --- |
| `rounded-control` | 8 px | Buttons, inputs, selects, rail items |
| `rounded-box` | 12 px | Content boxes, summary strip, cards, rail icons |
| `rounded-panel` | 16 px | Modals |
| Spacing | 4 px grid (steps 1, 2, 3, 4, 6, 8, 12) | All padding and gaps |
| `shadow-box` | 0 1 2 rgb(20 20 43 / 0.04) | Content boxes |
| `shadow-pop` | 0 12 32 rgb(20 20 43 / 0.16) | Drawers, modals, popovers |

### Layout

| Region | Size | Detail |
| --- | --- | --- |
| Icon rail | 72 px | Navy; white tile with the peak mark; 44 px icon buttons; active module = white tile with navy icon; Settings at the bottom; red alert badges |
| Section sidebar (removed) | — | Removed to match the design: a module's pages are the page tabs under the top bar |
| Top bar | 72 px | Collapse button, breadcrumb “Altely / Module / Page”, Ask Altely and organisation buttons (navy outline, radius 10), person avatar. The cycle and team pickers sit in the page header |
| Page tabs | under the top bar | Uppercase 14 px bold, about 24 px apart, 3 px navy underline on the active tab; one row per module (OKRs: Overview · List · Alignment · Check-ins · Planning · Reviews · Reports · Library) |
| Content | Full width, with side room | Scales to fill the window right of the icon rail at every screen size, with room kept on both sides: 48 px side padding from 1440 px wide, 32 px from 1024 px, 16 px below. No fixed maximum width: tables, boards and timelines stretch with the window; running text (descriptions, comments) keeps a readable line of about 80 characters. Page background #F4F6FB. PageHeader: kicker in blue #1F3FD1 (organisation · cycle · week), title 28 px bold, help, actions; then content boxes. |
| Side panel | 440 px | Floating card 12 px from the window edges, radius 16, shadow; context line and title; previous, next, expand and close buttons; footer actions |
| Modal | 560 px | 64 px from the top, radius 16, header and footer rules |

### Components used by the OKR pages

| Component | Spec | OKR use |
| --- | --- | --- |
| Button | h 36 (sm) or 44 (lg), radius 8; primary navy fill, outline navy border and text, ghost, danger | One primary action per page header; outline for the rest |
| FilterBar | Search icon + borderless input, selects h 36, toggles; one line | Every list (P2, P3, P6, P11, P12) |
| ViewSwitch | Navy-bordered segmented control, active segment navy | List / Board, Tree / Chart / Matrix |
| ContentBox | White, radius 12, shadow-box, heading row with a subtle divider | All lists and panels |
| SummaryStrip | White box, radius 12, line border; 3–4 cells with value (26 px bold), label and sub line, divided by lines (replaces the navy overview box) | P1, P4, P5, P10, P11 |
| DataTable | 14 px, header 600 muted, rows with subtle dividers and hover in page grey | List, reviews, reports, import |
| Field | Label 14 600 muted above; input radius 8, border line-input; focus = navy border + selected ring | Every form |
| StatusPill, ProgressBar, UnitTag, PersonAvatar | As above; avatars 28 px with initials | Every OKR row |
| DetailDrawer | 440 px side window with header, body and footer | P7, P8 and all side forms |
| Modal | 560 px | Override, change request, share |
| Toast with Undo | Bottom, after every write | Every save, check-in and delete |

## Feature specifications: shared rules

Eighteen features make up the OKR module. Each spec gives the purpose, the behaviour, the rules, the edge cases and how a team collaborates on it (status, sharing, working together and team planning); the calculations are in *Data model and rules* and the testable statements in *Acceptance criteria*.

The features follow the app menu: each main section below is a page tab in OKRs (or the place outside OKRs where the feature lives), and each feature sits under the page where it lives. Feature numbers F1–F18 stay the same, so references elsewhere in this document still hold.

### Collaboration model (applies to every feature)

Every OKR object is built for a team, not a single owner: anyone can discuss it, everyone sees the same status, it can be shared with the right people, several people can work on it at once, and teams plan it together. The five parts below are shared components, so each feature only adds what is specific to it.

| Part | What every feature gets |
| --- | --- |
| **Collaborate** | A discussion thread on every object, field and check-in; @mentions of people and teams; reactions; suggested edits from people without edit rights, which the owner accepts or declines; threads can be resolved and reopened |
| **Status** | One status vocabulary per object type, always shown as icon + word; every object shows owner, status, last updated by and when; status changes post to the team feed |
| **Share** | Copy link (opens the side window, respects permissions); share to a person, team, Slack or Teams channel or email with a preview card; add to a meeting agenda; export; private items are shared only with named people |
| **Work together** | One accountable owner plus up to 2 co-owners and any number of contributors; live presence (who is viewing or editing); live co-editing of text fields, with numbers and statuses saved per field so two people never overwrite each other; owner handoff with a note; follow to get updates |
| **Team planning** | Each feature has a part in the team planning session (new flow UF11, new page P14): a facilitated, time-boxed session where the team reviews last cycle, chooses objectives, writes key results, links work and checks capacity together |

**Roles in collaboration:** owner (accountable), co-owner (same edit rights), contributor (checks in on assigned KRs, edits linked work), commenter (comments and suggests, cannot edit), viewer (reads). A team lead can raise any team member to contributor for one cycle.

### Map component (MapCanvas)

One standard map component, used wherever OKRs are shown as a map: Overview › Map (company OKRs), Alignment › Chart and the strategy plan map. It follows the map tools people already know from Figma, Miro and Lucid, so it works the same everywhere.

| Part | Behaviour |
| --- | --- |
| Tools | **Pointer (V)**: select, open and drag cards; drag on empty space to box-select; Shift-click adds to the selection. **Hand (H, or hold Space)**: drag to pan; the cursor shows a hand |
| Pan | Hand tool, Space + drag, middle-mouse drag, two-finger scroll on a trackpad, arrow keys when the map has focus |
| Zoom | − and + step through 25, 50, 75, 100, 150 and 200%; the zoom menu offers the steps, 100%, Fit and Zoom to selection; Ctrl/⌘ + scroll and pinch zoom around the cursor; keys + / − / 0 (100%) / Shift+1 (fit) / Shift+2 (selection) |
| Level of detail | From 100% cards show everything chosen in Layers; below 60% only title, status and progress; below 35% coloured blocks, with the title on hover |
| Layers | Show or hide levels (strategic priorities, objectives, key results, teams, initiatives), card details (progress, confidence bar, NCS and trend, owners, team coverage) and lines (supports, depends on) |
| Minimap | Toggled in the toolbar; shows the whole map with the visible area as a frame; click or drag the frame to move |
| Drag and drop | Pointer tool only. A dragged card outlines valid targets in navy with a label ("Drop to link Product") and dims invalid ones. A drop that links or moves OKRs opens the confirm form; Esc cancels; every drop can be undone from the toast and shows in History |
| Expand and collapse | A chevron on each card hides or shows its children; the card shows how many are hidden |
| Layout | Top-down (default) or left-right. Positions are automatic: dragging changes links, not free positions |
| Saved view | Zoom, centre, layers and expanded cards are kept per person and carried in shared links; Reset view returns to Fit |
| Export | PNG or PDF of the visible area or the whole map, with the legend |

**Accessibility and performance**

- Each card is a focusable tree item (role treeitem with level and expanded state). Tab enters the map, arrow keys move between cards, Enter opens, Space selects; every map has a Rows or Outline view as the list alternative.
- Drag and drop has a keyboard path: select a card, press M, choose the target with the arrow keys, Enter to drop.
- Zoom and pan are not animated when the person has reduced motion on; toolbar buttons are 32 px with tooltips that name the shortcut.
- Only cards in view are rendered, so maps stay smooth at 500 cards.
- Acceptance criteria: AC34–AC38.

![Strategy › Company OKRs · Map](../../../public/specs/okr/pages/w-strategy-company-map.png) — wireframe source: [wireframes/w-strategy-company-map.html](wireframes/w-strategy-company-map.html)

## Strategy › Company OKRs

The landing page of the OKRs module (P1): the navy overview box, then company objectives as expandable rows. Features: F7.

### Company OKR views: Rows and Map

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

![Strategy › Company OKRs · Map](../../../public/specs/okr/pages/w-strategy-company-map.png) — wireframe source: [wireframes/w-strategy-company-map.html](wireframes/w-strategy-company-map.html)

### F7 Progress, status and confidence

#### Purpose and behaviour

**Purpose:** one honest signal per OKR that everyone reads the same way.

- **Progress** (0–100%) comes from the KR value against baseline and target; objective progress is the weighted average of its KRs (formulas in *Data model and rules*).
- **Expected progress** is a straight line from 0% at cycle start to 100% at the due date (setting: back-loaded curve for aspirational OKRs).
- **Calculated status:** On track (progress ≥ expected − 10 points), At risk (between expected − 25 and − 10), Off track (below expected − 25), Not started (no check-in yet), Done (target met), Closed (graded).
- **Owner override:** the owner can set another status with a reason; the override shows a small marker and expires at the next check-in unless renewed.
- **Confidence** is never averaged into progress. It is shown beside it, and a drop of 3 or more points in one week raises a "Confidence drop" flag for the team lead.
- Status rolls up to objectives as the worst status of committed KRs, unless the owner overrides.

#### **Collaboration, status, sharing and team planning**

| Aspect | How it works for progress, status and confidence |
| --- | --- |
| Collaborate | Every override shows its reason with a thread; anyone in the team can challenge an override, which asks the owner to confirm or change it |
| Status | The same status words and icons on every page, link preview, digest and export |
| Share | Link previews in Slack, Teams and email carry the live status chip and progress |
| Work together | On shared KRs the confidence of each contributor is shown as a spread (lowest–highest), not hidden in one average |
| Team planning | The team agrees a definition of done for each KR in the session; it is shown next to the status so everyone judges progress the same way |

#### Where it lives, screens and flows

- **Navigation:** every OKR row and side window; overview box on P1
- **Screens:** Status override, Confidence history and spread, List as a board
- **Flows:** UF4
- **Acceptance criteria:** AC7, AC8, AC9, AC31–AC33

## Execution

The outliner of all OKRs (P2), the objective and key result side windows (P7, P8) and their forms. Features: F2, F3, F4, F8.

### List views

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

![Execution · Cards view](../../../public/specs/okr/pages/w-exec-cards.png) — wireframe source: [wireframes/w-exec-cards.html](wireframes/w-exec-cards.html)

![Execution · Kanban view](../../../public/specs/okr/pages/w-exec-kanban.png) — wireframe source: [wireframes/w-exec-kanban.html](wireframes/w-exec-kanban.html)

![Execution · Timeline view](../../../public/specs/okr/pages/w-exec-timeline.png) — wireframe source: [wireframes/w-exec-timeline.html](wireframes/w-exec-timeline.html)

![Execution · Columns view](../../../public/specs/okr/pages/w-execution-columns.png) — wireframe source: [wireframes/w-execution-columns.html](wireframes/w-execution-columns.html)

### F2 Objectives

#### Purpose and behaviour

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

#### **Collaboration, status, sharing and team planning**

| Aspect | How it works for objectives |
| --- | --- |
| Collaborate | Threads on the title, description and each key result; suggested edits from team members, accepted or declined by the owner |
| Status | Approval state (Draft, In review, Approved, Published) and progress status side by side; last update by whom and when |
| Share | Link with a preview card (title, owner, progress, status); share to a channel; add to a meeting agenda; private objectives only with named people |
| Work together | One owner, up to 2 co-owners, contributors; live presence and co-editing of the description; owner handoff with a note that stays in history |
| Team planning | Candidate objectives are proposed by anyone in the session, grouped, and dot-voted (3 votes each); the top 3 become drafts |

#### Where it lives, screens and flows

- **Navigation:** Strategy › Company OKRs (P1), Execution (P2), objective side window (P7), Team › OKRs (P9)
- **Screens:** P1 Overview, P2 List, P7 Objective side window, New objective form, List views (Cards, Kanban, Timeline, Columns)
- **Flows:** UF2, UF3, UF10
- **Acceptance criteria:** AC2, AC16, AC21, AC26–AC30

### F3 Key results

#### Purpose and behaviour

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

#### **Collaboration, status, sharing and team planning**

| Aspect | How it works for key results |
| --- | --- |
| Collaborate | A thread per key result and per check-in; "Ask the owner" posts a question that the owner must answer or resolve |
| Status | Calculated status, confidence and the stale flag; who checked in last and when |
| Share | Share the KR card or its progress chart as a link or image; embed the live card in a meeting agenda |
| Work together | Shared key results: each contributor team checks in its own share and the owner sees the roll-up; contributors see the same chart and thread |
| Team planning | The team sets baselines together from the attached data, then runs a confidence poll on the proposed target (everyone votes 1–10); a spread wider than 4 points prompts a discussion before commit |

#### Where it lives, screens and flows

- **Navigation:** key result side window (P8), opened from any list; check-ins (P4); Home (P10)
- **Screens:** P8 Key result side window, New key result form
- **Flows:** UF2, UF4
- **Acceptance criteria:** AC3, AC4, AC22

### F4 Initiatives and linked work

#### Purpose and behaviour

**Purpose:** connect outcomes to the effort that should move them.

- Initiatives are the existing Altely Strategy object; a key result links to one or more initiatives, and an initiative can serve several key results.
- From a key result, "Add work" offers: link an existing initiative, create a new initiative, link a workspace, link tasks or a sprint.
- Linked work shows open/done counts, effort (planned vs spent hours where timesheets exist) and the next milestone.
- **Effort vs progress signal:** when more than 50% of the linked work is done but the key result is below 25% progress, the KR shows "Work done, outcome not moving".
- Initiatives keep their own status; they never set the KR progress unless the KR progress source is "initiatives" (then progress = weighted share of initiative milestones done).

#### **Collaboration, status, sharing and team planning**

| Aspect | How it works for initiatives and linked work |
| --- | --- |
| Collaborate | The initiative thread is shown in both the initiative and the KR side window, so delivery and outcome talk happen in one place |
| Status | Initiative status, task counts and the "work done, outcome not moving" signal; blocked tasks surface on the KR |
| Share | Share the initiative brief; workspaces and sprints link back to the KR they serve |
| Work together | Initiative owner plus task assignees; a workload view shows each person's linked work across KRs so nobody is overloaded |
| Team planning | For each draft KR the team adds the initiatives that should move it, then checks planned hours against team capacity before submitting |

#### Where it lives, screens and flows

- **Navigation:** key result side window › Work tab; Strategy › Initiatives; Work module
- **Screens:** New key result form (linked initiative), Capacity vs planned work
- **Flows:** UF2, UF11

### F8 Quality checker and AI assistance

#### Purpose and behaviour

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

#### **Collaboration, status, sharing and team planning**

| Aspect | How it works for quality checks and AI |
| --- | --- |
| Collaborate | Quality hints are visible to reviewers, who can add their own hint as a comment on the field |
| Status | Quality score A–D on every draft set; AI-drafted text is marked until a person edits or accepts it |
| Share | AI summaries can be shared only after a person has reviewed them; the shared version names the reviewer |
| Work together | In a session, Ask Altely suggestions appear for everyone at once, and the team keeps or drops each one |
| Team planning | A set check for the whole team: coverage of priorities, balance of leading and lagging KRs, number of milestone KRs, owner workload |

#### Where it lives, screens and flows

- **Navigation:** objective and key result forms; planning session (P14); reviews (P5)
- **Screens:** New objective form (quality score), Write key results in the session
- **Flows:** UF2, UF11
- **Acceptance criteria:** AC11

## Strategy › Alignment

The tree, chart and matrix from strategic priorities to team objectives (P3). Features: F5.

### F5 Alignment and dependencies

#### Purpose and behaviour

**Purpose:** show how every OKR supports the strategy, and make cross-team needs explicit.

- **Supports link:** team and department objectives link to a company objective, a strategic priority or a must-win battle. Links are many-to-many.
- **Alignment views:** Tree (left to right from the strategy), Chart (org chart with OKR counts and status), Matrix (teams × priorities, cells show linked OKRs), Cascade (top-down list).
- **Coverage check:** each priority shows how many OKRs support it; a priority with none shows "No OKRs support this" on P3 and in planning.
- **Orphans:** an OKR with no supports link is listed under "Not linked" and blocks approval of a team's OKR set (setting, on by default).
- **Dependencies:** a key result can request help from another team. The request has a description, a due date and a requested owner. States: Requested → Accepted / Declined (reason required) → Delivered. Accepted requests appear in the other team's OKRs tab and in both teams' check-ins.
- A declined dependency sets the requesting KR's risk flag and is surfaced in the next review.

#### **Collaboration, status, sharing and team planning**

| Aspect | How it works for alignment and dependencies |
| --- | --- |
| Collaborate | Each dependency has its own thread for negotiating scope and date between the two teams |
| Status | Requested / Accepted / Declined / Delivered; coverage colours per priority on the alignment views |
| Share | Share a filtered alignment view (for example one priority) by link; export it as an image for the board |
| Work together | Joint key results between teams; a named owner on each side of every dependency |
| Team planning | A dependency board during planning week where teams post requests and accept or decline them before the cycle starts |

#### Where it lives, screens and flows

- **Navigation:** Strategy › Alignment (P3) with Tree, Chart and Matrix views; planning board (P11)
- **Screens:** P3 Alignment tree, Alignment › Chart, Coverage matrix, Help request between teams
- **Flows:** UF6
- **Acceptance criteria:** AC10

## Home › Me (check-ins)

The weekly check-in form for every due key result (P4). Features: F6.

### F6 Weekly check-ins

#### Purpose and behaviour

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

#### **Collaboration, status, sharing and team planning**

| Aspect | How it works for check-ins |
| --- | --- |
| Collaborate | Replies and reactions on each check-in; the team lead can ask a follow-up question that stays attached to that week |
| Status | Per key result: due, done, skipped; team completion ("6 of 8") on the team page and Home |
| Share | An auto-composed weekly team update (what moved, risks, blockers) that the lead edits and posts to the team channel |
| Work together | Team check-in mode for the weekly meeting: the team walks through the KRs on one screen, each owner updates live, and presence shows who is in |
| Team planning | Each check-in can add "next steps" that become tasks on the linked initiative, so the weekly check-in also plans the next week |

#### Where it lives, screens and flows

- **Navigation:** Home › Me (check-ins) (P4); Home (P10); Team › Rhythm › weekly check-in mode
- **Screens:** P4 Friday check-in, Team check-in mode, Check-in rate by team and week
- **Flows:** UF4
- **Acceptance criteria:** AC5, AC6, AC18

## Execution › Cycle › Planning

The planning board (P11) and the team planning session (P14). Features: F9.

### F9 Planning and approval

#### Purpose and behaviour

**Purpose:** a short, structured planning week that ends with a published, linked set of OKRs.

- Planning board (P11) shows every unit as a column with its OKR set and a state: **Draft → In review → Approved → Published**.
- Company OKRs are approved by the CEO (or the strategy lead role); team OKRs by the department lead or the CEO (setting).
- Review comments sit on the objective or key result; the reviewer can approve, request changes or approve with comments.
- Checks before a set can be sent to review: every objective has a supports link, every KR has baseline, target and a linked initiative or priority, and limits are respected (warnings are allowed through with a note).
- Dependencies raised in planning must be accepted or declined before the cycle starts; open requests are listed on the board.
- "Publish cycle" moves the cycle to Active and notifies everyone. OKRs approved later are published one by one.

#### **Collaboration, status, sharing and team planning**

| Aspect | How it works for planning and approval |
| --- | --- |
| Collaborate | Review comments on each objective and KR; "Request changes" opens a thread that must be resolved before re-submitting |
| Status | Per team set: Draft, Peer feedback, In review, Approved, Published; the assigned reviewer and due date are shown |
| Share | "Ask for feedback" shares a draft set with peers or another team (comment only) before formal review |
| Work together | Co-drafting with presence; several reviewers can be assigned, with the rule "all must approve" or "any one approves" |
| Team planning | The team planning session (UF11, P14) is where the set is drafted; its output lands on the planning board as one set ready for peer feedback |

#### Where it lives, screens and flows

- **Navigation:** Execution › Cycle › Planning board (P11); Team › Start planning session (P14)
- **Screens:** P11 Cycle planning board, P14 Team planning session, Write key results in the session, Capacity vs planned work
- **Flows:** UF3, UF11
- **Acceptance criteria:** AC23, AC25

## Execution › Cycle › Close

Mid-cycle review and close (P5). Features: F10.

### F10 Reviews: mid-cycle, close and retrospective

#### Purpose and behaviour

**Purpose:** adapt in the middle, learn at the end.

- **Mid-cycle review** (default week 6 of 13): auto-drafted page with progress vs expected for each OKR, confidence trend, at-risk list, declined dependencies and stale KRs (no check-in in 14 days).
- **Change requests** during Active: change target, change due date, drop KR, add KR, change owner. Each needs a reason; committed OKR changes need approval from the approver role. Approved changes are logged and shown as markers on the progress chart.
- **Close:** each KR gets a final value and a score 0.0–1.0 (calculated, owner can adjust with a reason). Objective score = weighted average.
- **Retrospective per OKR:** what worked, what did not, what we learned (short text each) and a decision: Done · Carry over · Drop.
- **Team retrospective:** three questions plus the team's average confidence accuracy (how well confidence predicted the final score).
- Published review becomes a read-only page under Reviews and can be added to a Meetings agenda or the board pack.

#### **Collaboration, status, sharing and team planning**

| Aspect | How it works for reviews |
| --- | --- |
| Collaborate | The review draft is a pre-read; participants comment on items before the meeting; decisions and actions are recorded on each item |
| Status | Review: Draft, Scheduled, Held, Published; each decision: Open or Done, with an owner and due date |
| Share | Publish to the team feed and to board viewers; export as PDF; link from the meeting notes |
| Work together | Live review mode: shared screen with presence, an agenda timer per item, and a scribe role that captures decisions |
| Team planning | Retro learnings and carry-overs from the close review appear as the first step of the next team planning session |

#### Where it lives, screens and flows

- **Navigation:** Execution › Cycle › Close (P5); added to Meetings agendas and the board pack
- **Screens:** P5 Mid-cycle review, P5 Close, Target change request, Confidence accuracy
- **Flows:** UF5, UF7, UF8
- **Acceptance criteria:** AC12, AC13

## Reports

Cycle overview, trends and compare (P6). Features: F11.

### F11 Dashboards and reports

#### Purpose and behaviour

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

#### **Collaboration, status, sharing and team planning**

| Aspect | How it works for dashboards and reports |
| --- | --- |
| Collaborate | Comment on a chart point or a row; annotate a date with an event ("price change") that shows on every chart for that scope |
| Status | Every report shows its as-of time and the scope it covers |
| Share | Saved views shared with a team; scheduled email of a report; share link with the viewer's permissions; board pack PDF |
| Work together | Team dashboards that everyone in the team sees and can pin views to |
| Team planning | A planning report per team: last cycle's scores, capacity vs planned work, and coverage of priorities |

#### Where it lives, screens and flows

- **Navigation:** Reports (P6) with a report picker; overview boxes on P1 and P9
- **Screens:** P6 Reports, Progress trend, Cycle comparison, What changed between two dates
- **Flows:** UF9
- **Acceptance criteria:** AC24

## Execution › Cycle › Library

OKR templates by function and priority type (P12). Features: F17.

### F17 OKR library and templates

#### Purpose and behaviour

- Templates by function (sales, product, engineering, customer success, people, finance, operations) and by priority type (grow revenue, enter a market, improve retention, ISO certification).
- Each template holds an objective, 3–4 key results with suggested metrics (baselines blank) and suggested initiatives.
- Company templates: anyone can draft, admins publish, in the central Templates library.

#### **Collaboration, status, sharing and team planning**

| Aspect | How it works for the OKR library |
| --- | --- |
| Collaborate | Comments on templates and suggested improvements, which the template owner accepts |
| Status | Draft, Published, Retired; times used and average final score of OKRs started from it |
| Share | Share a team template with other teams or publish it to the company library |
| Work together | Co-authors on a template; the admin publishes |
| Team planning | Start a planning session from a template pack (for example "New market entry"), which pre-fills candidate objectives |

#### Where it lives, screens and flows

- **Navigation:** OKRs › OKR library (P12); “Start from template” in forms and the planning session
- **Screens:** P12 OKR library
- **Flows:** UF2, UF11

## Home › My team

The OKRs tab on a team page (P9). Features: F16.

### F16 Health metrics

#### Purpose and behaviour

**Purpose:** keep watching what must not break while the OKRs push for change (the OKR vs KPI separation).

- A unit can track up to 8 health metrics with a green/amber/red threshold (for example churn below 2%, uptime above 99.9%).
- Health metrics are checked in on the same Friday form but are not OKRs and have no score.
- A health metric in red for 2 weeks suggests creating a key result for it next cycle.

#### **Collaboration, status, sharing and team planning**

| Aspect | How it works for health metrics |
| --- | --- |
| Collaborate | Comment on a breach and agree an action in the thread |
| Status | Green, amber, red with a 4-week trend arrow |
| Share | Health panel on the team page and in the weekly digest; shareable by link |
| Work together | A named owner per metric, who checks it in each Friday |
| Team planning | The session reviews health metrics; any red for 2+ weeks is suggested as a key result candidate |

#### Where it lives, screens and flows

- **Navigation:** Team › OKRs (P9); Friday check-in form (P4)
- **Screens:** Health metrics panel, P9 Team › OKRs tab
- **Flows:** UF4, UF11

## Side window tabs

The History and Discussion tabs on every objective and key result. Features: F14, F18.

### F14 History and audit

#### Purpose and behaviour

**Purpose:** answer "what changed, when, and who changed it" for any date range.

- Every create, edit, delete, check-in, status override, link change and approval writes an event: actor, time, object, field, value before, value after, source (web, Slack, API, AI-accepted) and reason where required.
- History tab on each objective and KR: a timeline with filters by event type.
- Progress charts show markers for target changes, owner changes and overrides.
- "Compare two dates" (P6, and the History tab): values, statuses and the OKR set on date A vs date B, with the change list between them.
- Events are append-only. Deletions are soft for 30 days, then the object is removed but its events are kept, pseudonymised if the user is deleted.

#### **Collaboration, status, sharing and team planning**

| Aspect | How it works for history and audit |
| --- | --- |
| Collaborate | Comment on any history event ("why did this target change?"); the owner's answer stays with the event |
| Status | Change markers on charts and a change count per OKR in the cycle |
| Share | A compare view keeps both dates in its link, so the exact comparison can be shared |
| Work together | See every contributor's changes in one timeline; restore an earlier version of a text field |
| Team planning | A one-page summary of last cycle's history (target changes, overrides, missed check-ins) opens the team planning session |

#### Where it lives, screens and flows

- **Navigation:** History tab in each side window; Reports › Compare (P6)
- **Screens:** History tab, What changed between two dates
- **Flows:** UF5
- **Acceptance criteria:** AC14

### F18 Discussion and recognition

#### Purpose and behaviour

- Comment threads on objectives, KRs and single check-ins; mentions notify; resolved threads collapse.
- Reactions on check-ins (a small set) to make progress visible without a meeting.
- "Kudos" on a done KR posts to the team feed and the weekly digest.

#### **Collaboration, status, sharing and team planning**

| Aspect | How it works for discussion and recognition |
| --- | --- |
| Collaborate | This is the shared thread component every feature uses: mentions, replies, reactions, resolve |
| Status | Threads open or resolved; a count of unanswered questions per team on the team page |
| Share | Kudos post to the team feed and, if set, the team channel |
| Work together | A team feed that collects check-ins, status changes, decisions and kudos in one stream |
| Team planning | Highlights from the feed (kudos, resolved blockers) are collected into the retro step of the next session |

#### Where it lives, screens and flows

- **Navigation:** Discussion tab in each side window; Team › OKRs feed (P9); inbox
- **Screens:** Discussion and suggested edit, P7 Objective side window, P9 Team › OKRs tab
- **Acceptance criteria:** AC21

## Inbox

Notifications in the top bar, with email, Slack and Teams digests. Features: F12.

### F12 Notifications and digests

#### Triggers and channels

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

#### **Collaboration, status, sharing and team planning**

| Aspect | How it works for notifications |
| --- | --- |
| Collaborate | Mentions, replies in threads I take part in, and answers to my questions |
| Status | An inbox with read and unread, grouped by object; the digest lists what is still waiting on me |
| Share | Team channel routing: a team can send its OKR events to its own Slack or Teams channel |
| Work together | Contributors on shared KRs and both sides of a dependency are notified of changes; owner handoffs notify the new owner |
| Team planning | Planning-week reminders per checklist step, sent to the person who owns that step |

#### Where it lives, screens and flows

- **Navigation:** inbox in the top bar; Settings › Notifications; email, Slack and Teams
- **Screens:** Inbox and Monday digest
- **Flows:** UF4
- **Acceptance criteria:** AC18

## Settings › OKRs

Cycles, rules, scoring, check-ins and permissions (P13), plus Settings › Integrations. Features: F1, F13, F15.

### F1 Cycles

#### Purpose and behaviour

**Purpose:** a shared time box for setting, tracking and closing OKRs.

- Default: quarterly cycles inside a yearly cycle. Admins can add custom lengths (4–26 weeks) and a separate annual cycle for company objectives.
- States: **Planning** (drafts allowed, not visible in reports) → **Active** (check-ins open) → **Closing** (grading open, check-ins locked after the close date + 7 days) → **Closed** (read-only, stays in history).
- Planning opens 3 weeks before the start date by default; the admin sets the dates.
- An objective can span cycles (annual) while its key results belong to a quarter.
- Carry over at close copies an OKR into the next cycle with a link to its origin; the history of the original is kept.
- Edge cases: a team created mid-cycle can add OKRs in an Active cycle (flagged "added late"); a cycle cannot be deleted once it has check-ins, only archived.

#### **Collaboration, status, sharing and team planning**

| Aspect | How it works for cycles |
| --- | --- |
| Collaborate | A kickoff note and discussion thread on the cycle; leaders discuss date changes in the thread before the admin applies them |
| Status | Planning / Active / Closing / Closed with a countdown chip ("Planning closes in 4 days"); each team's readiness shown on the cycle: not started, drafting, in review, approved |
| Share | Kickoff announcement to everyone (in-app, email, Slack/Teams); a cycle calendar file (.ics) with planning week, check-in day, mid-cycle review and close |
| Work together | Admin and strategy lead co-own the cycle; a cycle champion per department follows up on teams that are late |
| Team planning | Each team gets a planning-week checklist with owners and due dates: retro of last cycle → draft → peer feedback → review → settle dependencies |

#### Where it lives, screens and flows

- **Navigation:** Settings › OKRs (P13); cycle picker in the top bar; planning board (P11)
- **Screens:** Cycle setup, Settings › OKRs
- **Flows:** UF1, UF3, UF8
- **Acceptance criteria:** AC1

### F13 Permissions and visibility

#### Roles and rights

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

#### **Collaboration, status, sharing and team planning**

| Aspect | How it works for permissions and visibility |
| --- | --- |
| Collaborate | A commenter role: can comment and suggest edits, cannot change values; guests (external advisors) follow in wave 3 |
| Status | Access requests: Pending, Granted, Denied, each with who decided and when |
| Share | Share with people, teams or by link; links for board members can expire on a date |
| Work together | An owner can delegate edit rights on an OKR to a contributor for one cycle; the delegation is logged |
| Team planning | During planning week the team lead can open drafting rights to every team member; they close automatically when the set is submitted |

#### Where it lives, screens and flows

- **Navigation:** Share in every side window; Settings › OKRs › Approvals and permissions
- **Screens:** Share, Settings › OKRs
- **Acceptance criteria:** AC15, AC24

### F15 Integrations

#### Integrations by wave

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

#### **Collaboration, status, sharing and team planning**

| Aspect | How it works for integrations |
| --- | --- |
| Collaborate | Replies in a Slack or Teams thread about an OKR are saved to its Altely thread (wave 2) |
| Status | Sync status per connector: connected, last sync time, failed with the reason |
| Share | Altely links unfurl in Slack, Teams and Jira with a live status card |
| Work together | Jira and Linear assignees on linked issues appear as contributors on the KR |
| Team planning | Import backlog epics from Jira or Linear as candidate initiatives in the planning session |

#### Where it lives, screens and flows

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

*(diagram: OKR cycle · how the ten flows connect — see the web page)*

The Friday check-in runs every week; the mid-cycle review changes it through approved requests, and the close feeds carry-overs and lessons into the next plan.

## Mockups

Every feature screen is a desktop wireframe at 1440 px in the Altely layout (see Page anatomy): icon rail, top bar, one tab row, page header, toolbar and content box. Side windows and forms are shown open over the page they belong to. Build from these and from the page wireframes; nothing is a narrow or mobile layout. All names and numbers are Northwind sample data.

### P1 Strategy › Company OKRs

![Strategy › Company OKRs · Rows](../../../public/specs/okr/pages/w-strategy-company-rows.png) — wireframe source: [wireframes/w-strategy-company-rows.html](wireframes/w-strategy-company-rows.html)

The overview box answers "are we on track" in four numbers; the scoreboard rows expand to key results, and clicking any row opens the side window.

### P8 Key result side window

![Key result side window](../../../public/specs/okr/pages/w-side-kr.png) — wireframe source: [wireframes/w-side-kr.html](wireframes/w-side-kr.html)

The side window opens over any list and keeps the row highlighted. The chart shows the gap to the expected line and a marker where the target changed; baseline is locked after the first check-in.

### P4 Friday check-in

![Form: Weekly check-in](../../../public/specs/okr/pages/w-form-checkin.png) — wireframe source: [wireframes/w-form-checkin.html](wireframes/w-form-checkin.html)

One form for all due key results: the last and expected values sit beside the input, the status updates live, and an At risk result asks for the blocker and offers Request help.

### P3 Alignment tree

![Strategy › Alignment](../../../public/specs/okr/pages/w-strategy-alignment.png) — wireframe source: [wireframes/w-strategy-alignment.html](wireframes/w-strategy-alignment.html)

The tree reads left to right from strategy to teams; each priority shows how many team OKRs support it, and unlinked OKRs are listed apart until someone links them.

### P11 Cycle planning board

![Execution › Cycle › Planning](../../../public/specs/okr/pages/w-cycle-planning.png) — wireframe source: [wireframes/w-cycle-planning.html](wireframes/w-cycle-planning.html)

Each team's set moves Draft → In review → Approved; quality issues, open dependencies and uncovered priorities are visible before anyone can publish the cycle.

### Pages

**P2 Execution** (F2, F3, F7): outliner grouped by team, search and filters on one line, bulk edit.

![Execution](../../../public/specs/okr/pages/w-execution.png) — wireframe source: [wireframes/w-execution.html](wireframes/w-execution.html)

**P7 Objective side window** (F2, F5, F18): presence avatars, supports chain, key results and the latest discussion.

![Objective side window](../../../public/specs/okr/pages/w-side-objective.png) — wireframe source: [wireframes/w-side-objective.html](wireframes/w-side-objective.html)

**P5 Reviews › Mid-cycle review** (F10): drafted summary, at-risk list with a decision per item, change requests to approve.

![Reports › Mid-cycle review](../../../public/specs/okr/pages/w-reports-review.png) — wireframe source: [wireframes/w-reports-review.html](wireframes/w-reports-review.html)

**P5 Reviews › Close** (F10): final value, score, adjustment with reason, decision, and the retrospective per OKR.

![Execution › Cycle › Close](../../../public/specs/okr/pages/w-cycle-close.png) — wireframe source: [wireframes/w-cycle-close.html](wireframes/w-cycle-close.html)

**P6 Reports › Cycle overview** (F11): progress vs expected by week and status by team.

![Reports › Overview](../../../public/specs/okr/pages/w-reports-overview.png) — wireframe source: [wireframes/w-reports-overview.html](wireframes/w-reports-overview.html)

**P9 Team › OKRs tab** (F2, F16, F18): priorities supported, team OKRs, health metrics and the team feed.

![Home › My team](../../../public/specs/okr/pages/w-home-team.png) — wireframe source: [wireframes/w-home-team.html](wireframes/w-home-team.html)

**P10 Home › My OKRs** (F6, F12): check-ins due, my key results, items waiting on me, company priorities.

![Home › Me](../../../public/specs/okr/pages/w-home-me.png) — wireframe source: [wireframes/w-home-me.html](wireframes/w-home-me.html)

**P12 OKR library** (F17): templates by function and priority type, with usage and average score.

![Execution › Cycle › Library](../../../public/specs/okr/pages/w-cycle-library.png) — wireframe source: [wireframes/w-cycle-library.html](wireframes/w-cycle-library.html)

**P13 Settings › OKRs** (F1, F7, F13): cycles and rhythm, limits and quality, status rules, approvals.

![Settings › OKRs › Cycle](../../../public/specs/okr/pages/w-settings-okrs-cycle.png) — wireframe source: [wireframes/w-settings-okrs-cycle.html](wireframes/w-settings-okrs-cycle.html)

**P14 Team planning session** (UF11, F9): session steps, timer, presence and dot voting on candidate objectives.

![Execution › Cycle › Session](../../../public/specs/okr/pages/w-cycle-session.png) — wireframe source: [wireframes/w-cycle-session.html](wireframes/w-cycle-session.html)

### Forms

**New objective** (F2, F8): supports link, live quality score, type, owner and co-owners, visibility.

![Form: New objective](../../../public/specs/okr/pages/w-form-objective.png) — wireframe source: [wireframes/w-form-objective.html](wireframes/w-form-objective.html)

**New key result** (F3, F4): metric type, direction, baseline, target, unit, weight, progress source, linked initiative, contributing teams, with a live progress preview.

![Form: New key result](../../../public/specs/okr/pages/w-form-kr.png) — wireframe source: [wireframes/w-form-kr.html](wireframes/w-form-kr.html)

**Status override** (F7): new status and a required reason, which expires at the next check-in.

![Form: Status override](../../../public/specs/okr/pages/w-form-override.png) — wireframe source: [wireframes/w-form-override.html](wireframes/w-form-override.html)

**Target change request** (F10): current and new target, effective date, reason and approver.

![Form: Target change request](../../../public/specs/okr/pages/w-form-change.png) — wireframe source: [wireframes/w-form-change.html](wireframes/w-form-change.html)

**Help request between teams** (F5): the request form and the receiving team's accept or decline.

![Form: Help request to another team](../../../public/specs/okr/pages/w-form-dependency.png) — wireframe source: [wireframes/w-form-dependency.html](wireframes/w-form-dependency.html)

**Share** (F13): people, teams and channels with roles, general access, post to channel, copy link.

![Form: Share](../../../public/specs/okr/pages/w-form-share.png) — wireframe source: [wireframes/w-form-share.html](wireframes/w-form-share.html)

**Discussion and suggested edit** (F18): accept or decline a suggestion, threaded replies with mentions.

![Key result side window · Discussion tab](../../../public/specs/okr/pages/w-form-discussion.png) — wireframe source: [wireframes/w-form-discussion.html](wireframes/w-form-discussion.html)

**Cycle setup** (F1): name, type, dates and the cycle timeline with the mid-cycle review.

![Settings › OKRs › Cycle](../../../public/specs/okr/pages/w-settings-okrs-cycle.png) — wireframe source: [wireframes/w-settings-okrs-cycle.html](wireframes/w-settings-okrs-cycle.html)

**Import** (F15): column mapping and a preview with errors per row.

![Settings › OKRs › Import](../../../public/specs/okr/pages/w-settings-okrs-import.png) — wireframe source: [wireframes/w-settings-okrs-import.html](wireframes/w-settings-okrs-import.html)

**Write key results in the session** (UF11, F8): live quality hints, co-editing and the confidence poll.

![Execution › Cycle › Session](../../../public/specs/okr/pages/w-cycle-session.png) — wireframe source: [wireframes/w-cycle-session.html](wireframes/w-cycle-session.html)

### Graphs

**Progress trend** (F11): each objective against the expected line.

![Reports › Overview](../../../public/specs/okr/pages/w-reports-overview.png) — wireframe source: [wireframes/w-reports-overview.html](wireframes/w-reports-overview.html)

**Confidence history and spread** (F7): median confidence and the lowest–highest band of contributors.

![Key result side window](../../../public/specs/okr/pages/w-side-kr.png) — wireframe source: [wireframes/w-side-kr.html](wireframes/w-side-kr.html)

**Check-in rate by team and week** (F6, F11).

![Reports › Teams](../../../public/specs/okr/pages/w-reports-teams.png) — wireframe source: [wireframes/w-reports-teams.html](wireframes/w-reports-teams.html)

**Confidence accuracy** (F10): mid-cycle confidence against the final score.

![Reports › Cycles](../../../public/specs/okr/pages/w-reports-cycles.png) — wireframe source: [wireframes/w-reports-cycles.html](wireframes/w-reports-cycles.html)

**Cycle comparison** (F11): score, completion and check-in rate over four cycles.

![Reports › Cycles](../../../public/specs/okr/pages/w-reports-cycles.png) — wireframe source: [wireframes/w-reports-cycles.html](wireframes/w-reports-cycles.html)

**Coverage matrix** (F5, Alignment › Matrix): teams × priorities.

![Strategy › Alignment](../../../public/specs/okr/pages/w-strategy-alignment.png) — wireframe source: [wireframes/w-strategy-alignment.html](wireframes/w-strategy-alignment.html)

**Capacity vs planned work** (F4, F9): planned hours on linked initiatives against team capacity.

![Strategy › Initiatives · Workload view](../../../public/specs/okr/pages/w-init-workload.png) — wireframe source: [wireframes/w-init-workload.html](wireframes/w-init-workload.html)

**What changed between two dates** (F14, Reports › Compare).

![Reports › Compare](../../../public/specs/okr/pages/w-reports-compare.png) — wireframe source: [wireframes/w-reports-compare.html](wireframes/w-reports-compare.html)

### Views and states

**Alignment › Chart** (F5): org chart with OKR status counts per unit.

![Strategy › Alignment](../../../public/specs/okr/pages/w-strategy-alignment.png) — wireframe source: [wireframes/w-strategy-alignment.html](wireframes/w-strategy-alignment.html)

**List as a board** (F7): OKRs grouped by status.

![Execution · Kanban view](../../../public/specs/okr/pages/w-exec-kanban.png) — wireframe source: [wireframes/w-exec-kanban.html](wireframes/w-exec-kanban.html)

**History tab** (F14): timeline of every change with who, when and why.

![Key result side window · History tab](../../../public/specs/okr/pages/w-side-history.png) — wireframe source: [wireframes/w-side-history.html](wireframes/w-side-history.html)

**Inbox and Monday digest** (F12).

![Inbox](../../../public/specs/okr/pages/w-inbox.png) — wireframe source: [wireframes/w-inbox.html](wireframes/w-inbox.html)

**Health metrics panel** (F16): thresholds, trend and the suggestion to make a red metric a key result.

![Home › My team](../../../public/specs/okr/pages/w-home-team.png) — wireframe source: [wireframes/w-home-team.html](wireframes/w-home-team.html)

**Empty, loading and error states** (all pages).

![Execution · empty, loading and error states](../../../public/specs/okr/pages/w-exec-states.png) — wireframe source: [wireframes/w-exec-states.html](wireframes/w-exec-states.html)

**Team check-in mode** (F6): the weekly meeting view with agenda, live editing and next steps.

![Home › My team · Team check-in mode](../../../public/specs/okr/pages/w-team-checkin.png) — wireframe source: [wireframes/w-team-checkin.html](wireframes/w-team-checkin.html)

## Data model and rules

Nine tables hold the OKR module, and one append-only event table records every change; progress, status and scores are always derived from the stored values, never typed in.

### Objects

| Table | Key fields | Relations |
| --- | --- | --- |
| `okr_cycle` | id, org\_id, name, type (annual/quarter/custom), start\_date, end\_date, planning\_opens, close\_date, state | has many objectives |
| `objective` | id, cycle\_id, unit\_type, unit\_id, owner\_id, title, description, type (committed/aspirational), visibility, approval\_state, weight, tags, origin\_objective\_id, deleted\_at | belongs to cycle and unit; has many key results |
| `objective_link` | objective\_id, target\_type (objective/priority/must\_win), target\_id | many-to-many "supports" |
| `key_result` | id, objective\_id, owner\_id, title, metric\_type, direction, baseline, target, range\_low, range\_high, unit, weight, due\_date, progress\_source, cadence, current\_value, current\_confidence, status\_override, override\_reason, override\_until | belongs to objective |
| `kr_link` | key\_result\_id, target\_type (initiative/priority/workspace/sprint/task), target\_id | at least one initiative or priority link required |
| `kr_contributor` | key\_result\_id, user\_id or team\_id, share\_pct | shared key results |
| `checkin` | id, key\_result\_id, author\_id, value, confidence, note, blocker, effective\_date, entered\_at, source, skipped\_reason | belongs to key result |
| `dependency` | id, from\_kr\_id, to\_unit\_id, owner\_id, description, due\_date, state, decline\_reason | between teams |
| `review` | id, cycle\_id, scope\_type, scope\_id, kind (mid/close), summary, state, published\_at; child rows per OKR: score, worked, not\_worked, learned, decision | per scope |
| `okr_event` | id, org\_id, actor\_id, occurred\_at, object\_type, object\_id, field, value\_before, value\_after, source, reason | append-only |

### Progress formulas

Increase or decrease key results (clamped to 0–1):

```latex
p = \min\left(1, \max\left(0, \frac{v - b}{t - b}\right)\right)
```

where *v* is the current value, *b* the baseline and *t* the target; the same formula works for decrease because *t − b* is negative.

- **Stay above / stay below:** progress is 1 while the latest value is on the right side of the threshold, else 0; status follows the last 2 check-ins.
- **Within range:** 1 inside the range; outside it, progress falls off linearly to 0 at a distance equal to the range width.
- **Milestone:** 0 or 1.
- **Child key results:** weighted average of the children's progress.
- **Initiatives source:** share of linked initiative milestones done, weighted by milestone weight.

Objective progress is the weighted average of its key results:

```latex
P = \frac{\sum_i w_i \, p_i}{\sum_i w_i}
```

### Expected progress and status

```latex
E(d) = \frac{d - d_{start}}{d_{due} - d_{start}}
```

| Status | Rule (gap = progress − expected, in points) |
| --- | --- |
| Not started | No check-in yet and the cycle is under 2 weeks old |
| On track | gap ≥ −10 |
| At risk | −25 ≤ gap < −10, or confidence ≤ 4 |
| Off track | gap < −25 |
| Done | progress = 100% |
| Stale (flag) | No check-in in 14 days |

- An owner override replaces the calculated status until the next check-in; the reason is required and stored as an event.
- Objective status = the worst status among its committed key results, unless overridden.
- Thresholds (10 and 25 points) are organisation settings.

### Scoring at close

- Default score = final progress, rounded to one decimal (0.0–1.0).
- Display bands: 0.0–0.3 red, 0.4–0.6 amber, 0.7–1.0 green. For aspirational OKRs 0.7 counts as success; for committed OKRs 1.0 is expected.
- **Confidence accuracy** per team = 1 minus the mean absolute difference between mid-cycle confidence / 10 and the final score.

### Business rules

1. A key result must link to at least one initiative or priority before its objective can leave Draft.
2. Team and department objectives must have a supports link (setting, on by default).
3. Baseline locks at the first check-in; target, due date, owner and weight changes after Active are logged with a reason; for committed OKRs they need approval.
4. Check-ins are append-only; a correction is a new check-in with the same effective date and "correction" source.
5. Everything is deletable by its editors; deletions are soft for 30 days and logged.
6. A closed cycle is read-only; only admins can reopen it, and the reopening is logged.
7. OKR scores are never exported to compensation or performance-review modules.

### History queries the event log must answer

- What was the value, status and confidence of any KR on any date?
- What changed between date A and date B, and who changed it?
- Which targets were changed in the cycle, by how much, and why?
- How many check-ins were due vs entered, per team and week?

## Acceptance criteria and delivery

The module ships in three waves: wave 1 is the core loop (cycle, OKRs, check-ins, status, history), wave 2 adds planning approval, reviews, AI and chat tools, and wave 3 adds data connectors and the API. The statements below become the tests.

### Acceptance criteria

| ID | Feature | When … | Then … |
| --- | --- | --- | --- |
| AC1 | F1 | an admin publishes a cycle | its state becomes Active, every OKR in it is Published and each owner is notified within 1 minute |
| AC2 | F2 | a team objective has no supports link | Send to review is disabled and the reason is shown |
| AC3 | F3 | a KR has no linked initiative or priority | the objective cannot leave Draft |
| AC4 | F3 | the first check-in is saved | the baseline field is locked and shows a lock icon with the date |
| AC5 | F6 | an owner submits 5 check-ins with Submit all | 5 check-in rows and 5+ events are stored, statuses update on every page in the same session, and the team feed shows the update with who and when |
| AC6 | F6 | a check-in is back-dated 10 days | it is stored with effective date and entry time, and the chart places it on the effective date |
| AC7 | F7 | progress is 30 points below expected | status shows Off track on P1, P2, P7 and Home |
| AC8 | F7 | an owner overrides status | a reason is required, a marker shows on the status chip, and the override clears at the next check-in |
| AC9 | F7 | confidence drops by 3+ points in a week | the team lead gets an in-app alert |
| AC10 | F5 | a dependency is declined | a reason is required and the requesting KR shows a risk flag |
| AC11 | F8 | a KR title starts with "Launch" | the quality hint "This reads like a task" appears before saving |
| AC12 | F10 | a target change is requested on a committed OKR | the approver receives a request; on approval the chart shows a marker on the effective date |
| AC13 | F10 | the cycle is closed | every KR has a score, each OKR has a decision, and carry-overs exist as drafts in the next cycle with an origin link |
| AC14 | F14 | a user picks two dates in Compare | the page lists every changed value, status and OKR with before, after, actor and time |
| AC15 | F13 | a viewer opens a private OKR link | access is denied and nothing about the OKR is shown |
| AC16 | F2 | an objective with check-ins is deleted | it moves to trash for 30 days, a delete event is logged, and it can be restored |
| AC17 | F15 | a CSV import has 3 bad rows | the preview lists the 3 rows with the error per row and imports the rest only on confirm |
| AC18 | F12 | a KR owner misses Friday | a reminder goes out Monday 09:00 local time; after a second miss the team lead is told |

**Collaboration acceptance criteria**

| ID | Feature | When … | Then … |
| --- | --- | --- | --- |
| AC19 | All | two people open the same objective | each sees the other's avatar in the side window within 2 seconds |
| AC20 | All | two people edit the description at the same time | both changes are kept; numbers and statuses are saved per field and never overwrite each other silently |
| AC21 | F2 | a team member without edit rights suggests a new title | the owner gets the suggestion and can accept or decline; the decision is logged |
| AC22 | F3 | a shared KR has contributors from 2 teams | each team checks in its own share and the owner's chart shows the roll-up and the confidence spread |
| AC23 | F9 | a draft set is shared for feedback | peers can comment but not edit, and the set shows "Peer feedback" on the planning board |
| AC24 | F11 | a report link is shared with a board viewer | the viewer sees only company OKRs and published reviews |
| AC25 | UF11 | a team runs a planning session and submits | the set appears on the planning board, votes and decisions are stored with the session, and each new owner is notified |
| AC26 | F2 | a person switches the List view | the same OKRs show with the same search and filters, and that view is kept for the person on their next visit |
| AC27 | F2 | a Kanban card is dropped in another status column | the status override opens with the reason required; cancelling leaves the status unchanged |
| AC28 | F2 | a Timeline bar's end is dragged | the objective's due date changes, shows in its History tab, and other viewers see it in the same session |
| AC29 | F2 | Columns starts with Team and Sales is selected | the next column lists only Sales objectives, and the one after lists the selected objective's key results |
| AC30 | F2 | a shared link to the List is opened | it opens in the view, grouping and filters it was shared with |
| AC31 | F7 | Map is chosen in the Company OKRs box on the Overview | the company, its strategic priorities, company objectives and supporting teams show as a tree, with the same cycle and filters as Rows |
| AC32 | F7 | a company objective has no key result with a team | its card shows the count in red, a dashed No team yet card sits under it, and the gap banner counts its key results |
| AC33 | F7 | a team is dragged onto an objective, or Assign a team is used | the link form opens; once saved, the team card shows under the objective and the link appears in the objective's History tab |
| AC34 | MapCanvas | Ctrl/⌘ + scroll over the map | it zooms around the cursor point within 25–200%, and the zoom menu shows the new level |
| AC35 | MapCanvas | the Hand tool is on, or Space is held, and the map is dragged | the map pans; no card moves, opens or is selected |
| AC36 | MapCanvas | Key results is turned on in Layers | key result cards appear under each objective, and the setting is kept on the next visit and in a shared link |
| AC37 | MapCanvas | a card is dragged onto an invalid target | the target stays dimmed, the drop is refused and nothing changes |
| AC38 | MapCanvas | a card is moved with the keyboard (M, arrow keys, Enter) | the same confirm form opens as with the mouse, and Undo in the toast reverts it |
| AC39 | Page anatomy | any page in any module is opened | views can be chosen only in the toolbar's view switch; no sidebar, tab or menu item opens a view |
| AC40 | Page anatomy | a page shows several groups, for example one per strategic priority | the groups are collapsible sections in one content box under one toolbar; no group has its own search, filter, view switch or actions |
| AC41 | Page anatomy | the view is changed | only the content changes: tab, breadcrumb, search, filters and grouping stay, and the URL changes only its view part |
| AC42 | Page anatomy | rows are selected in Table | a selection bar with the count and Bulk edit appears over the toolbar's left side; Esc clears the selection |
| AC43 | Page anatomy | any two pages are opened | the top bar, tab row, header, toolbar and content start on the same left edge and at the same heights; the tab row sits directly under the top bar |
| AC44 | Page anatomy | the view is switched, for example Rows to Map | the summary strip, toolbar and header stay as they were; only the body of the content box changes, and the view's own tools appear in the box header |
| AC45 | Boxes | any page is opened | main boxes have no collapse button and no navy fill; group sections and side panels can collapse, are open by default and remember the choice |

### Non-functional requirements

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

### Delivery roadmap

*(diagram: Delivery roadmap · 3 waves, proposed gates — see the web page)*

Each wave ends with a proposed gate; no dates are set yet, so the bands show order, not time.

### Open questions

- Should individual OKRs be offered at all, or only team OKRs with personal contributions?
- Which approver applies when a team sits under two departments?
- Are back-loaded expected-progress curves needed in wave 1, or only the straight line?

## Sources

- [Locke & Latham (2002), Building a practically useful theory of goal setting, American Psychologist](<https://goal-lab.psych.umn.edu/orgpsych/2020/readings/5.%20Motivation/Locke%20&%20Latham%20(2002).pdf>)
- [Locke & Latham (2006), New directions in goal-setting theory](https://home.ubalt.edu/tmitch/642/Articles%20syllabus/locke%20latham%20new%20dir%20GS%20curr%20dir%20psy%20sci%202006.pdf)
- [Mento, Steel & Karren (1987), goal-setting meta-analysis](https://zenodo.org/records/1258559/files/article.pdf)
- [Mankins & Steele (2005), Turning great strategy into great performance, Bain / HBR](https://www.bain.com/ja/insights/turning-great-strategy-into-great-performance)
- [London Business School: two-thirds of senior managers can't name their firm's top priorities](https://www.london.edu/news-and-events/news/two-thirds-of-senior-managers-cant-name-their-firms-top-priorities)
- [Fortune (2015): your boss probably has no clue what your company's top priorities are](https://fortune.com/2015/12/08/company-priorities-communication-strategy/)
- [Sull, Homkes & Sull (2015), Why strategy execution unravels, HBR (abstract)](https://library.au.int/fr/node/425701)
- [Microsoft Learn: Viva Goals retirement](https://learn.microsoft.com/en-gb/viva/goals/goals-retirement)
- [Rework: Best OKR software 2026 (WorkBoard–Quantive acquisition)](https://resources.rework.com/ja/tools/performance-management/best-okr-software-2026)
- [Hackceleration: best OKR software 2026](https://hackceleration.com/labs/best/okr-software)
- [Tability: OKR software benchmark 2026](https://www.tability.io/compare/overall-best)
- [Mooncamp: 27 best OKR software in 2026](https://mooncamp.com/blog/best-okr-software)
- [Capterra: Quantive StrategyAI](https://www.capterra.com/p/156365/Gtmhub/)
