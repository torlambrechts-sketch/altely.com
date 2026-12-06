# Betelos — instructions for Claude Code

## Sources of truth
- docs/handover.md: structure, data model, rules, design tokens, components, page specs, tests. Read it before any work.
- reference/prototype.html: behaviour and look. Open it in a browser and read the named prototype function before building a feature. Never copy its DOM-string rendering; rebuild with React components.
- reference/mockups/: screenshots of the chosen designs and of the prototype.
- docs/decisions.md: decisions made during the build. Add to it whenever the prototype and the handover disagree.

## Stack
Next.js App Router, TypeScript strict, Tailwind with tokens from app/tokens.css, shadcn/ui wrapped in components/betelos, Vercel. Zod for every input. React Query for server data. Vitest for unit tests, Playwright for e2e.

Database: **Turso (libSQL, EU region aws-eu-north-1)**, not Supabase (see docs/decisions.md). Drizzle ORM; schema in `db/schema/`, migrations in `db/migrations/` (drizzle-kit), demo seed in `db/seed/`. Auth: Better Auth on the same database. SQLite has no row-level security, so tenant isolation and permissions live in code:
- Every query goes through `lib/db` helpers that take a `Ctx` (org id + user) and always filter by `org_id`. Never query a table from a page or component.
- Permission checks are pure functions in `lib/domain/permissions.ts`, called by server actions before every write.
- Where the handover says "RLS", read "lib/db scoping + lib/domain/permissions".

Env: `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `BETTER_AUTH_SECRET` (see .env.example). In cloud sessions the proxy injects the Turso token; set `TURSO_AUTH_TOKEN=proxy-injected`.

## Rules
- Reuse components/betelos. Never build a second search bar, list, table, view switch or modal. If something is missing, extend the shared component.
- Pages never compute status, progress or permissions; call lib/domain.
- Every write to foundations, foundation_items, objectives and key_results goes through lib/db/writeWithEvents (diff + events rows).
- English only. No mobile layouts yet (min width 1280).
- No right-hand sidebars. Filters on the search line. More than 3 options = dropdown. No description under page titles (help icon instead).
- Buttons: radius 8 px, one size per page.
- Every write shows a toast with Undo. Everything is deletable, with a confirm.
- Seed data: a demo organisation (Northwind Group, built from the prototype's sample data) in db/seed/. It is demo data only; do not resolve demo-data questions (e.g. who sits in which unit) in code. e2e tests run against it.
- Ask before deciding anything listed under "Open decisions" in docs/handover.md.

## Binding: data and components (from Tor)
- **All data is database driven.** Names, units, people, labels, terms, statuses lists, menu counts, org settings: read from the database, never written into components or pages. The only allowed constants are design tokens and the fixed enums in `lib/domain/enums.ts`.
- If something must be hard-coded for now, add it to `docs/hardcoded.md` (what, where, why, how to remove it) in the same commit.
- **Everything is component based, on one wireframe.** Every page is AppShell → PageHeader → optional OverviewBox → ContentBox(es) with FilterBar + ViewSwitch + DataTable/KanbanBoard. Never hand-build page layout or a one-off list; extend components/betelos instead.

## Working method
- Build in the four waves in docs/handover.md section "Instructions for Claude Code". Do not start a wave until the previous wave's acceptance tests pass.
- One branch and pull request per feature. Start each PR description with a short plan naming the prototype functions you read.
- Attach Playwright screenshots at 1440 x 1000 of every changed page.

## Done means
- Typecheck, lint, unit and e2e tests pass.
- The page matches the prototype at 1440 px.
- No hard-coded colours, no raw shadcn imports in app/.
