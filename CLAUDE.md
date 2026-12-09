# Betelos — instructions for Claude Code

Betelos is being rebuilt one feature at a time, together with Tor. The earlier build lives on the `archive/v1` branch; it is history, not a spec.

## How we work
- One feature at a time. Each feature starts with a short spec (what it does, what it does not do, the screens, the data) that Tor approves before any code.
- Push back when scope grows: say what the extra costs and suggest the smaller version.
- Ask with options and a recommendation (AskUserQuestion, recommended option first).
- Log each shipped feature in `docs/features.md` (date, spec summary, what was left out).
- This is an MVP: keep implementation and tests lean; get things running first.

## Stack
Next.js App Router, TypeScript strict, Tailwind with tokens from `app/tokens.css`, Radix primitives wrapped in `components/betelos`, Vercel. Zod for every input. Vitest for unit tests, Playwright (+ axe) for e2e.

Database: Turso (libSQL, EU). Drizzle ORM; schema in `db/schema/`, migrations in `db/migrations/` (drizzle-kit), product defaults and the demo seed in `db/seed/`.

Auth: email + password (scrypt hashes in `users`), sessions in `sessions` (only a hash of the token is stored; cookie `bt_session`). Private orgs need a signed-in user who is a person in that org (`people.user_id`). The demo org (`orgs.is_demo`, Northwind Group) is open to everyone; there the avatar menu switches demo person (cookie `bt_person`). Email goes through Brevo (`lib/email`); without a key, e2e writes mails to `EMAIL_OUTBOX`.

Env: `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `UNDO_SECRET`, `BREVO_API_KEY`, `EMAIL_FROM`, `APP_URL` (see `.env.example`). Local dev and e2e use SQLite files (`file:./local.db`, `file:./e2e.db`). In cloud sessions the proxy injects the Turso token: use the https:// URL, `TURSO_AUTH_TOKEN=proxy-injected` and `NODE_USE_ENV_PROXY=1`.

## Rules
- **Shared components only.** Pages compose from `components/betelos` (AppShell → PageHeader → ContentBox with FilterBar / ViewSwitch / DataTable / KanbanBoard / CardGrid). Never build a second table, search bar, view switch or modal; extend the shared one.
- **Tenant scoping.** Every query goes through `lib/db` helpers that take a `Ctx` and filter by `org_id`. Pages and components never query tables.
- **Permissions** are pure functions in `lib/domain/permissions.ts`, checked by server actions before every write. Pages never compute status, progress or permissions; that lives in `lib/domain`.
- **Every write shows a toast with Undo**; everything deletable has a confirm. Tracked tables write through `lib/db/writeWithEvents` (diff + events + undo).
- **Text** is plain English in `lib/strings.ts` (read with `useT()` on the client, `ctx.t` on the server). Navigation is `lib/nav.ts`. No hard-coded colours: use the tokens.
- **A test per feature**: a unit test for its `lib/domain` logic and an e2e spec for its happy path, including Undo.
- English only. Desktop only for now (min width 1280).

## Done means
- `npm run check` (typecheck, lint, unit) and `npx playwright test --trace off` pass. Rebuild (`npm run build`) before e2e: the e2e server runs `next start`.
- Screenshots at 1440 x 1000 of changed pages, shown to Tor.
