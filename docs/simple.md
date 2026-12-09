# The new, simpler Betelos (/[org]/s)

A clean new app next to the existing one, built from the design canvas (WS mockups, Betelos theme). For now it has **one page: Home** (mockup WS01). Nothing else is built yet.

## Shell
- `app/[org]/s/layout.tsx` with `components/betelos/simple/SimpleShell.tsx`: a navy rail with labelled icons and a top bar (path, search, organisation, person menu). None of the main app's menus, sidebar or tabs.
- Its menu is database driven like the rest: `nav_items` whose keys start with `s.` (today only `s.home`). The main app's shell leaves those out, and the simple shell shows only those (`lib/db/views.ts` `simpleShellData`).
- To make this possible the main app's pages moved into the route group `app/[org]/(main)/` with the AppShell in `(main)/layout.tsx`. URLs do not change. `app/[org]/layout.tsx` now only holds the providers and the item drawer, which both apps share.

## Home (`/[org]/s/home`, mockup WS01)
- Navy box with four answers: **Are we on track?** (company key results on track, net confidence and its change since last week), **What needs me?** (decisions, my check-ins, blocks), **What moved?** (key results updated this week, the latest change, how many still miss a check-in; links to the feed), **What needs a look?** (the worst off-track or at-risk company key result; opens in the drawer). Double size adds check-ins by week and key-result health.
- **Teams**: every department and team on one line: lead, members, key results (the unit's own plus company key results its members own), health, confidence, checked in this week.
- **What moved recently**: the change log; items open in the drawer.

## Rules (lib/domain/simple.ts, tested)
- Net confidence = (on track + completed − off track) / key results with a status × 100; not started is left out.
- A unit's key results are those under its objectives; the top unit's are the company objectives.

## Next (designed, not built)
My team, Me, standup, check-in, backlog and the rest of the WS/WT screens, one at a time.
