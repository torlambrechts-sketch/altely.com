# Betelos — instructions for Claude Code

## Sources of truth
- docs/handover.md: structure, data model, rules, design tokens, components, page specs, tests. Read it before any work.
- reference/prototype.html: behaviour and look. Open it in a browser and read the named prototype function before building a feature. Never copy its DOM-string rendering; rebuild with React components.
- reference/mockups/: screenshots of the chosen designs and of the prototype.
- docs/decisions.md: decisions made during the build. Add to it whenever the prototype and the handover disagree.

## Stack
Next.js App Router, TypeScript strict, Tailwind with tokens from app/tokens.css, shadcn/ui wrapped in components/betelos, Vercel. Zod for every input. React Query for server data. Vitest for unit tests, Playwright for e2e.

Database: **Turso (libSQL, EU region aws-eu-north-1)**, not Supabase (see docs/decisions.md). Drizzle ORM; schema in `db/schema/`, migrations in `db/migrations/` (drizzle-kit), product defaults and demo seed in `db/seed/`. Auth: email + password (scrypt hashes in `users`), sessions in `sessions` (only a hash of the token is stored; cookie `bt_session`), helpers in `lib/auth` and `lib/db/auth.ts`. Private orgs require a signed-in user who is a person in that org (`people.user_id`). The demo org (`orgs.is_demo`) is open to everyone; there the avatar menu switches demo person (cookie `bt_person`). Public pages: `/` (landing), `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password/[token]`, `/verify-email/[token]`, `/invite/[token]`. Email goes through Brevo (`lib/email`, env `BREVO_API_KEY`, `EMAIL_FROM`, `APP_URL`); without a key, e2e writes mails to `EMAIL_OUTBOX`. `npm run email:test -- you@example.com` sends a test. SQLite has no row-level security, so tenant isolation and permissions live in code:
- Every query goes through `lib/db` helpers that take a `Ctx` (org id + user) and always filter by `org_id`. Never query a table from a page or component.
- Permission checks are pure functions in `lib/domain/permissions.ts`, called by server actions before every write.
- Where the handover says "RLS", read "lib/db scoping + lib/domain/permissions".

Env: `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `UNDO_SECRET` (signs undo tokens) (see .env.example). Local dev and e2e use a SQLite file (`file:./local.db`, `file:./e2e.db`). In cloud sessions the proxy injects the Turso token: use the https:// URL, `TURSO_AUTH_TOKEN=proxy-injected` and `NODE_USE_ENV_PROXY=1`.

This is an MVP / demo site: keep implementation and tests lean; get things running first.

## Rules
- Reuse components/betelos. Never build a second search bar, list, table, view switch or modal. If something is missing, extend the shared component.
- Pages never compute status, progress or permissions; call lib/domain.
- Every write to foundations, foundation_items, objectives and key_results goes through lib/db/writeWithEvents (diff + events rows).
- English only. No mobile layouts yet (min width 1280).
- The prototype wins on look and behaviour: when a rule here would make a page differ from reference/prototype.html, follow the prototype and note it in docs/decisions.md. Check every page against docs/parity/.
- Clicking an item highlights it and opens the item detail drawer from the right, as in the prototype (S.sel / S.drawer). No permanent right-hand sidebar; the drawer is not a sidebar.
- View switches are segmented buttons (navy outline), as in the prototype. Filters are dropdowns on the search line.
- No description under page titles (help icon instead).
- Buttons: radius 8 px, one size per page.
- Every write shows a toast with Undo. Everything is deletable, with a confirm.
- Seed data: a demo organisation (Northwind Group, built from the prototype's sample data) in db/seed/. It is demo data only; do not resolve demo-data questions (e.g. who sits in which unit) in code. e2e tests run against it.
- Ask before deciding anything listed under "Open decisions" in docs/handover.md.

## Binding: data and components (from Tor)
- **All data is database driven.** Names, units, people, navigation (`nav_items`), every UI label/placeholder/message (`ui_strings`, read with `useT()` / `ctx.t`), terms, menu counts, org settings: read from the database, never written into components or pages. New text = a new `ui_strings` key in `db/seed/product.ts`. The only allowed constants are design tokens and the fixed enums in `lib/domain/enums.ts`.
- If something must be hard-coded for now, add it to `docs/hardcoded.md` (what, where, why, how to remove it) in the same commit.
- **Everything is component based, on one wireframe.** Every page is AppShell → PageHeader (with its optional `overview`: the navy box and its hide/show and double-size controls) → ContentBox(es) with FilterBar + ViewSwitch + DataTable/KanbanBoard (or MapCanvas for maps). Items open in the shared ItemDrawer (`useItem` / `itemKey`). Never hand-build page layout, a one-off list, a chart or a map; extend components/betelos instead (overview/, drawer/, map/MapCanvas). The overview is always `PageHeader overview={{ boxKey, label, summary, double, children }}` with content from `OverviewStats`, `OverviewRow`, `OverviewPanel`, `OverviewMore`; never a navy box or controls built in a page.

## Working method
- Build in the nine waves in docs/handover.md section "Instructions for Claude Code". Do not start a wave until the previous wave's acceptance tests pass.
- One branch and pull request per feature. Start each PR description with a short plan naming the prototype functions you read.
- Attach Playwright screenshots at 1440 x 1000 of every changed page.

## Done means
- Typecheck, lint, unit and e2e tests pass.
- The page matches the prototype at 1440 px.
- No hard-coded colours, no raw shadcn imports in app/.
