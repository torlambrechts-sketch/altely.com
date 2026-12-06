# Decision log

One line per decision made during the build. Newest first.

| Date | Decision | Why | Decided by |
| --- | --- | --- | --- |
| 2026-12-06 | Database is Turso (libSQL, EU) instead of Supabase; Drizzle ORM, Better Auth | Tor's choice; database already provisioned | Tor |
| 2026-12-06 | Without RLS, tenant scoping lives in lib/db (every query takes Ctx and filters org_id) and permissions in lib/domain/permissions | SQLite has no row-level security | Claude (follows from Turso) |
| 2026-12-06 | All data database driven; any hard-coded value logged in docs/hardcoded.md | Tor | Tor |
| 2026-12-06 | Every page built from components/betelos on one wireframe (AppShell, PageHeader, OverviewBox, ContentBox, FilterBar, ViewSwitch, DataTable) | Tor | Tor |
| 2026-12-06 | Seed is a demo organisation (Northwind Group); open questions about its membership are not resolved in code | It is demo data | Tor |
| 2026-12-06 | Unit types: prototype Function → `department`, Entity → `company`, Group → `group`, Team → `team`; unit gets a `headcount` column | Handover uses the DB names; prototype stores headcount per unit | Claude |
| 2026-12-06 | Added a `people` table (name, initials, title, colour) linked to auth users | Handover references owner_id/lead_id/person_id but defines no people table; demo people have no logins | Claude |
| 2026-12-06 | Department objectives are ordinary objectives with unit_id and supports_id | Initiatives, goals, check-ins and Health work for departments without new components | Tor |
| 2026-12-06 | The top unit picker switches the whole app (not a filter) | Leaders of a unit work in their own strategy | Tor |
| 2026-12-06 | Department strategy = inherit + extend, draft → approved, guardrails only stricter | Departments own their part without strategy sprawl | Tor |
