# Hard-coded values

All data in Betelos is database driven: people, units, navigation (`nav_items`) and all UI text (`ui_strings`). Anything that is still hard-coded is listed here with where it lives and how to remove it. Add a row in the same commit that introduces it; delete the row when it is gone.

| What | Where | Why | How to remove |
| --- | --- | --- | --- |
| Design tokens (colours, type, radius) | `app/tokens.css` | Allowed: the design system | Per-org theming later (`orgs.settings`) |
| Fixed enums: unit types, member roles/statuses, nav kinds, statuses | `lib/domain/enums.ts` | Vocabulary the code branches on; labels come from `ui_strings` | — |
| Icon name → icon component map | `components/betelos/Icon.tsx` | Icon names are stored in `nav_items.icon`; the drawing is code | — |
| Home view keys (`my`, `team`, `department`, `organization`) and Settings tab keys (`structure`, `departments`, `teams`, `users`) | `app/[org]/home/page.tsx`, `app/[org]/settings/organization/page.tsx` | URL values the pages switch on; labels come from `nav_items` | — |
| Plan view keys (`outline`, `list`, `kanban`) and Foundation tab keys (`overview`, `pillars`, `wtp`, `htw`, `horizons`, `values`, `history`) with the sections each tab edits | `components/betelos/plan/PlanView.tsx`, `components/betelos/foundation/FoundationView.tsx` | URL values and layout; labels come from `ui_strings` | Move tab definitions to `nav_items` (kind `tab`) if orgs need to change them |
| View and tab keys for Strategy tree (`tree`, `chart`, `matrix`, `cascade`), department Foundation tabs, Check-ins (`attention`, `all`) and Health views | `components/betelos/tree`, `foundation/DeptFoundationView.tsx`, `execution/*` | URL/state values; labels from `ui_strings` | As above |
| View keys for Inbox (`list`, `board`), Goals, Templates (`cards`, `list`, `kanban`), Tasks (`board`, `list`) | `components/betelos/home`, `components/betelos/work` | Component state; labels from `ui_strings` | — |
| Email layout colours (inline hex) | `lib/email/render.ts` | Email clients do not support CSS variables | Generate from `app/tokens.css` at build time |
| Product name "Betelos" (rail logo letter, page title) | `NEXT_PUBLIC_APP_NAME` env | Open decision: name may change | — (single config value by design) |
| Product defaults for navigation and UI text | `db/seed/product.ts` | Seed source for the `nav_items` / `ui_strings` rows (not read by the app) |
| Default roles for a new organisation | `db/seed/product.ts` (`DEFAULT_ROLES`), read by sign-up | New orgs need roles before any data exists | Move to product-level rows (org null) like `nav_items` |
| Landing page preview numbers (Northwind example) | `ui_strings` `landing.preview.*` | Marketing copy, editable in the database | — | Edit rows in the database; orgs can override |
| Demo organisation (Northwind Group) | `db/seed/demo.ts`, `db/seed/demo-strategy.json` (incl. department strategies, KPIs, check-ins, goals, work, comments, templates, shout-outs) | Seed source only (not read by the app) | — |
| Home dashboard link targets (my-work, strategy/plan, meetings/actions …) | `components/betelos/home/MyDashboard.tsx` (`go`) | Routes are app structure, like links in other components | Read targets from `nav_items` keys |
| "Written back from meetings" list is always empty | `lib/db/homeDash.ts` (`writtenBack`) | Actions do not yet record the task they created | Add `actions.task_id` and list those tasks |
| "Ask Betelos" button is an inactive placeholder | `components/betelos/AppShell.tsx` | Feature not built; shown for parity with the prototype | Build the assistant and wire the button |
| Health priority limits default (5 company priorities, 3 objectives per team) | `lib/domain/health.ts` (`DEFAULT_LIMITS`) | Product default used when `orgs.settings.limits` is not set | Add limits to the org settings page |
| Stand-up buttons are inactive placeholders ("Post stand-up · due today", sidebar "Stand-up due" card) | `components/betelos/work/MyWork.tsx` (Ribbon), `components/betelos/SidebarWidget.tsx` (standup), `lib/db/homeDash.ts` (`standup`) | Stand-ups are not built yet | Add stand-up posts (table, form, "due today" rule) and wire the buttons |
| Portfolio agent answers are rule-based | `components/betelos/lab/Brief.tsx` (AgentAnswer), `lib/domain/brief.ts` | Ask Betelos (AI) is not built; the read and the three ready-made questions are worked out from the data | Replace with the assistant when it exists |
| Spend thresholds (on plan within 10 %, at risk past 50 % under / 20 % over) | `lib/domain/brief.ts` | Product rule for the demo | Move to org settings if teams need their own |
