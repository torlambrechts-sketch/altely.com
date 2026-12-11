# Altely (working name Betelos) — instructions for Claude Code

The product is called Altely; code, folders and the repository keep the working name Betelos. It is being rebuilt one feature at a time, together with Tor. The earlier build lives on the `archive/v1` branch; it is history, not a spec.

## How we work
- One feature at a time. Each feature starts with a short spec (what it does, what it does not do, the screens, the data) that Tor approves before any code.
- Push back when scope grows: say what the extra costs and suggest the smaller version.
- Ask with options and a recommendation (AskUserQuestion, recommended option first).
- Log each shipped feature in `docs/shipped.md` (date, spec summary, what was left out).
- This is an MVP: keep implementation and tests lean; get things running first.

## Stack
Next.js App Router, TypeScript strict, Tailwind with tokens from `app/tokens.css`, Radix primitives wrapped in `components/betelos`, Vercel. Zod for every input. Vitest for unit tests, Playwright (+ axe) for e2e.

Database: Turso (libSQL, EU). Drizzle ORM; schema in `db/schema/`, migrations in `db/migrations/` (drizzle-kit), product defaults and the demo seed in `db/seed/`.

Auth: email + password (scrypt hashes in `users`), sessions in `sessions` (only a hash of the token is stored; cookie `bt_session`). Private orgs need a signed-in user who is a person in that org (`people.user_id`). The demo org (`orgs.is_demo`, Northwind Group) is open to everyone; there the avatar menu switches demo person (cookie `bt_person`). Email goes through Brevo (`lib/email`); without a key, e2e writes mails to `EMAIL_OUTBOX`.

Env: `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `UNDO_SECRET`, `BREVO_API_KEY`, `EMAIL_FROM`, `APP_URL`, `CRON_SECRET` (weekly demo re-seed; see `.env.example`). Local dev and e2e use SQLite files (`file:./local.db`, `file:./e2e.db`). In cloud sessions the proxy injects the Turso token: use the https:// URL, `TURSO_AUTH_TOKEN=proxy-injected` and `NODE_USE_ENV_PROXY=1`.

## Specs (read first)
- `docs/platform/`: rules for every module (navigation, page anatomy, components, visual style, collaboration). Never redefine these in a feature.
- `docs/features/<feature>/`: `requirements.md` (features, flows, acceptance criteria `OKR-AC-nn` in EARS form), `screens.md` (one section per screen), `design.md` (data and rules), `tasks.md` (build slices linked to ACs).
- `docs/screens/README.md`: the catalogue of every screen. Before building or changing a screen, open its row, its spec section and its layout file `docs/screens/wireframes/<id>.html` — nothing else. Map every value to tokens; never copy a hex code or pixel value.
- Each task names the AC IDs it satisfies; each e2e test names the AC ID it proves.
- Where this file and the specs differ on layout, the specs win; tell Tor. Known difference: the specs replace the navy overview with a white summary strip (`SummaryStrip`).
- Spec files marked "Generated" come from Tor's spec documents; do not edit them by hand. `tasks.md` and `docs/shipped.md` are kept by hand.

## Rules
- **Shared components only.** Pages compose from `components/betelos` (AppShell → PageHeader → ContentBox with FilterBar / ViewSwitch / DataTable (flat or `tree`) / KanbanBoard / CardGrid). Never build a second table, search bar, view switch or modal; extend the shared one.
- **Tenant scoping.** Every query goes through `lib/db` helpers that take a `Ctx` and filter by `org_id`. Pages and components never query tables.
- **Permissions** are pure functions in `lib/domain/permissions.ts`, checked by server actions before every write. Pages never compute status, progress or permissions; that lives in `lib/domain`.
- **Every write shows a toast with Undo**; everything deletable has a confirm. Tracked tables write through `lib/db/writeWithEvents` (diff + events + undo).
- **Text** is plain English in `lib/strings.ts` (read with `useT()` on the client, `ctx.t` on the server). Navigation is `lib/nav.ts`. No hard-coded colours: use the tokens.
- **A test per feature**: a unit test for its `lib/domain` logic and an e2e spec for its happy path, including Undo.
- English only. Desktop only for now (min width 1280).

## UI system (enforced by lint)
Three layers. Change a lower layer only on purpose, and update the catalogue (`/<org>/dev/ui`) in the same PR.
1. **Tokens** (`app/tokens.css`: primitives → semantic; `app/globals.css` @theme exposes only these):
   - colours by role: `page surface soft selected fg fg-2 fg-muted line line-subtle line-input accent accent-hover on-accent* danger danger-fg danger-bg track`, status `--st-<on|risk|off|done|ns>-*`, unit types `--unit-<type>-*`;
   - type: `text-xs 12 · sm 14 · base 16 · lg 20 · xl 28 · 2xl 40`. Body and controls 14, page titles xl;
   - spacing: 4 px grid, whole steps only (1 2 3 4 6 8 12); radius: `rounded-control` 8, `rounded-box` 12, `rounded-panel` 16, `rounded-full`;
   - elevation: `shadow-box`, `shadow-pop`; layout sizes: `--size-rail sidebar topbar content drawer modal card popover`.
2. **Components** (`components/betelos`): fixed variants, no `className`/`style` overrides (Button `variant`/`size`, Select `width`, TextArea `mono`). Each owns its empty, loading, disabled and error states.
3. **Templates** (`components/betelos/templates`):
   - `ListPage`: PageHeader (kicker, help, title, actions, optional navy overview) → PageTabs → list sections;
   - `ListBox`: ContentBox + FilterBar (search, filters, count, view switch) + table / board / cards, with the item's `DetailDrawer`;
   - `DetailDrawer`: right-hand panel (`?open=<kind>:<id>`), title, tabs, fields, actions, loading and empty states. Escape, X or a click outside closes it.
   - `OverviewPage`: PageHeader → PageTabs → optional header card → row of answer tiles → main (two thirds) and side (one third) columns (Home, Strategy › Foundation).
   Pages fill template slots; they never lay out boxes themselves. New page types (form) become templates when the first feature needs them.

The `design/tokens` lint rule rejects one-off sizes (`text-[13px]`, `w-[420px]`), arbitrary `var()` classes, half spacing steps, default Tailwind radii, shadows and palette colours. Pages may import only from `@/components/betelos`. The catalogue has a Playwright screenshot baseline (`e2e/shell.spec.ts-snapshots`); after an intended visual change, run e2e with `--update-snapshots` and review the image.

Accessibility bar: WCAG 2.1 AA. Every e2e page check runs axe (no serious or critical issues), everything works by keyboard with a visible focus ring, and text contrast is at least 4.5:1.

## Done means
- `npm run check` (typecheck, lint, unit) and `npx playwright test --trace off` pass. Rebuild (`npm run build`) before e2e: the e2e server runs `next start`.
- Screenshots at 1440 x 1000 of changed pages, shown to Tor.
