# OKR feature spec (Altely) — read this before building any OKR screen

This folder is the source of truth for the OKR feature. It is generated from the spec document; do not edit it by hand — ask Tor to change the spec.

- `okr-feature-spec.md` — the full spec: navigation, page anatomy, one specification per page (Purpose, Header, Summary, Toolbar, Content, Side panel, Components), feature rules, data model and acceptance criteria.
- `wireframes/<id>.html` — the exact desktop layout of each screen at 1440 px. Open it to read structure, order, widths and spacing. Rendered images are in `public/specs/okr/pages/<id>.png`. Published page: https://altely.com/specs/okr-feature-spec.html

## How to use the wireframes
1. Find the screen below; read its specification in `okr-feature-spec.md` (section "Page wireframes and specification").
2. Match the layout in `wireframes/<id>.html`: which regions exist, their order, what sits on one line, what is a box, what is a side window.
3. Build it with the shared components and templates in `components/betelos`. Map every colour, size, radius and shadow to the tokens in `app/tokens.css` — the wireframes use plain values only as a reference; never copy a hex code or pixel value into the app.
4. Desktop only (1440 x 1000 reference, min width 1280). There are no mobile layouts.
5. Where `CLAUDE.md` and this spec differ on a screen's layout, this spec wins; flag the difference to Tor.

The design canvas on claude.ai (board `PW-<page>` for each `w-<page>`) is for design work only. It is not readable from here and is not binding until a change lands in this folder.

## Screens (53)

| ID | Screen | Layout | Image |
| --- | --- | --- | --- |
| `w-home-company` | Home › Company | [html](wireframes/w-home-company.html) | [png](../../../public/specs/okr/pages/w-home-company.png) |
| `w-home-team` | Home › My team | [html](wireframes/w-home-team.html) | [png](../../../public/specs/okr/pages/w-home-team.png) |
| `w-home-me` | Home › Me | [html](wireframes/w-home-me.html) | [png](../../../public/specs/okr/pages/w-home-me.png) |
| `w-strategy-foundation` | Strategy › Foundation | [html](wireframes/w-strategy-foundation.html) | [png](../../../public/specs/okr/pages/w-strategy-foundation.png) |
| `w-strategy-company-rows` | Strategy › Company OKRs · Rows | [html](wireframes/w-strategy-company-rows.html) | [png](../../../public/specs/okr/pages/w-strategy-company-rows.png) |
| `w-strategy-company-map` | Strategy › Company OKRs · Map | [html](wireframes/w-strategy-company-map.html) | [png](../../../public/specs/okr/pages/w-strategy-company-map.png) |
| `w-strategy-alignment` | Strategy › Alignment | [html](wireframes/w-strategy-alignment.html) | [png](../../../public/specs/okr/pages/w-strategy-alignment.png) |
| `w-strategy-initiatives` | Strategy › Initiatives | [html](wireframes/w-strategy-initiatives.html) | [png](../../../public/specs/okr/pages/w-strategy-initiatives.png) |
| `w-strategy-history` | Strategy › History | [html](wireframes/w-strategy-history.html) | [png](../../../public/specs/okr/pages/w-strategy-history.png) |
| `w-execution` | Execution | [html](wireframes/w-execution.html) | [png](../../../public/specs/okr/pages/w-execution.png) |
| `w-execution-columns` | Execution · Columns view | [html](wireframes/w-execution-columns.html) | [png](../../../public/specs/okr/pages/w-execution-columns.png) |
| `w-cycle-planning` | Execution › Cycle › Planning | [html](wireframes/w-cycle-planning.html) | [png](../../../public/specs/okr/pages/w-cycle-planning.png) |
| `w-cycle-session` | Execution › Cycle › Session | [html](wireframes/w-cycle-session.html) | [png](../../../public/specs/okr/pages/w-cycle-session.png) |
| `w-cycle-close` | Execution › Cycle › Close | [html](wireframes/w-cycle-close.html) | [png](../../../public/specs/okr/pages/w-cycle-close.png) |
| `w-cycle-library` | Execution › Cycle › Library | [html](wireframes/w-cycle-library.html) | [png](../../../public/specs/okr/pages/w-cycle-library.png) |
| `w-cycle-trash` | Execution › Cycle › Trash | [html](wireframes/w-cycle-trash.html) | [png](../../../public/specs/okr/pages/w-cycle-trash.png) |
| `w-follow-me` | Follow-up › For me | [html](wireframes/w-follow-me.html) | [png](../../../public/specs/okr/pages/w-follow-me.png) |
| `w-follow-all` | Follow-up › All | [html](wireframes/w-follow-all.html) | [png](../../../public/specs/okr/pages/w-follow-all.png) |
| `w-inbox` | Inbox | [html](wireframes/w-inbox.html) | [png](../../../public/specs/okr/pages/w-inbox.png) |
| `w-inbox-settings` | Inbox › Settings | [html](wireframes/w-inbox-settings.html) | [png](../../../public/specs/okr/pages/w-inbox-settings.png) |
| `w-reports-overview` | Reports › Overview | [html](wireframes/w-reports-overview.html) | [png](../../../public/specs/okr/pages/w-reports-overview.png) |
| `w-reports-teams` | Reports › Teams | [html](wireframes/w-reports-teams.html) | [png](../../../public/specs/okr/pages/w-reports-teams.png) |
| `w-reports-cycles` | Reports › Cycles | [html](wireframes/w-reports-cycles.html) | [png](../../../public/specs/okr/pages/w-reports-cycles.png) |
| `w-reports-compare` | Reports › Compare | [html](wireframes/w-reports-compare.html) | [png](../../../public/specs/okr/pages/w-reports-compare.png) |
| `w-reports-review` | Reports › Mid-cycle review | [html](wireframes/w-reports-review.html) | [png](../../../public/specs/okr/pages/w-reports-review.png) |
| `w-reports-board` | Reports › Board pack | [html](wireframes/w-reports-board.html) | [png](../../../public/specs/okr/pages/w-reports-board.png) |
| `w-reports-saved` | Reports › Saved | [html](wireframes/w-reports-saved.html) | [png](../../../public/specs/okr/pages/w-reports-saved.png) |
| `w-settings-structure` | Settings › Organization › Structure | [html](wireframes/w-settings-structure.html) | [png](../../../public/specs/okr/pages/w-settings-structure.png) |
| `w-settings-departments` | Settings › Organization › Departments | [html](wireframes/w-settings-departments.html) | [png](../../../public/specs/okr/pages/w-settings-departments.png) |
| `w-settings-teams` | Settings › Organization › Teams | [html](wireframes/w-settings-teams.html) | [png](../../../public/specs/okr/pages/w-settings-teams.png) |
| `w-settings-users` | Settings › Organization › Users | [html](wireframes/w-settings-users.html) | [png](../../../public/specs/okr/pages/w-settings-users.png) |
| `w-settings-periods` | Settings › Organization › Periods | [html](wireframes/w-settings-periods.html) | [png](../../../public/specs/okr/pages/w-settings-periods.png) |
| `w-settings-okrs-cycle` | Settings › OKRs › Cycle | [html](wireframes/w-settings-okrs-cycle.html) | [png](../../../public/specs/okr/pages/w-settings-okrs-cycle.png) |
| `w-settings-okrs-import` | Settings › OKRs › Import | [html](wireframes/w-settings-okrs-import.html) | [png](../../../public/specs/okr/pages/w-settings-okrs-import.png) |
| `w-settings-integrations` | Settings › Integrations | [html](wireframes/w-settings-integrations.html) | [png](../../../public/specs/okr/pages/w-settings-integrations.png) |
| `w-page-regions` | Page regions: the same stack on every page | [html](wireframes/w-page-regions.html) | [png](../../../public/specs/okr/pages/w-page-regions.png) |
| `w-side-objective` | Objective side window | [html](wireframes/w-side-objective.html) | [png](../../../public/specs/okr/pages/w-side-objective.png) |
| `w-side-kr` | Key result side window | [html](wireframes/w-side-kr.html) | [png](../../../public/specs/okr/pages/w-side-kr.png) |
| `w-side-history` | Key result side window · History tab | [html](wireframes/w-side-history.html) | [png](../../../public/specs/okr/pages/w-side-history.png) |
| `w-form-discussion` | Key result side window · Discussion tab | [html](wireframes/w-form-discussion.html) | [png](../../../public/specs/okr/pages/w-form-discussion.png) |
| `w-form-objective` | Form: New objective | [html](wireframes/w-form-objective.html) | [png](../../../public/specs/okr/pages/w-form-objective.png) |
| `w-form-kr` | Form: New key result | [html](wireframes/w-form-kr.html) | [png](../../../public/specs/okr/pages/w-form-kr.png) |
| `w-form-checkin` | Form: Weekly check-in | [html](wireframes/w-form-checkin.html) | [png](../../../public/specs/okr/pages/w-form-checkin.png) |
| `w-form-override` | Form: Status override | [html](wireframes/w-form-override.html) | [png](../../../public/specs/okr/pages/w-form-override.png) |
| `w-form-change` | Form: Target change request | [html](wireframes/w-form-change.html) | [png](../../../public/specs/okr/pages/w-form-change.png) |
| `w-form-dependency` | Form: Help request to another team | [html](wireframes/w-form-dependency.html) | [png](../../../public/specs/okr/pages/w-form-dependency.png) |
| `w-form-share` | Form: Share | [html](wireframes/w-form-share.html) | [png](../../../public/specs/okr/pages/w-form-share.png) |
| `w-exec-cards` | Execution · Cards view | [html](wireframes/w-exec-cards.html) | [png](../../../public/specs/okr/pages/w-exec-cards.png) |
| `w-exec-kanban` | Execution · Kanban view | [html](wireframes/w-exec-kanban.html) | [png](../../../public/specs/okr/pages/w-exec-kanban.png) |
| `w-exec-timeline` | Execution · Timeline view | [html](wireframes/w-exec-timeline.html) | [png](../../../public/specs/okr/pages/w-exec-timeline.png) |
| `w-exec-states` | Execution · empty, loading and error states | [html](wireframes/w-exec-states.html) | [png](../../../public/specs/okr/pages/w-exec-states.png) |
| `w-team-checkin` | Home › My team · Team check-in mode | [html](wireframes/w-team-checkin.html) | [png](../../../public/specs/okr/pages/w-team-checkin.png) |
| `w-init-workload` | Strategy › Initiatives · Workload view | [html](wireframes/w-init-workload.html) | [png](../../../public/specs/okr/pages/w-init-workload.png) |
