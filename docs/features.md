# Features

The product is rebuilt one feature at a time. Each entry: date, what it does, what was left out on purpose.

## 0. Foundation (2026-12-09)
- Public pages: landing, sign in, sign up, forgot / reset password, verify email, invite.
- App shell (icon rail, section sidebar, top bar with unit switch and person menu) and an empty Home.
- Settings › Organization: units (structure, departments, teams) and users: add, invite, import CSV, change role / home unit, delete, all with Undo.
- Demo organisation Northwind Group with roles, 15 people and 13 units; no other data.
- Left out: everything else from v1 (strategy, plans, work, meetings, governance, maps, lab). It is on the `archive/v1` branch.

## 1. UI system v1 (2026-12-09)
- Tokens in two layers (primitives → semantic). Tailwind is reset to our scales only: 6 type sizes, a 4 px spacing grid, 3 radii + full, 2 shadows, 2 animation durations.
- Every component snapped to the scales: 20 font sizes became 6, and leftover feature tokens were removed. Controls take variants only.
- Templates: ListPage, ListBox (table / board / cards + search, filters) and DetailDrawer. Settings › Organization uses them; people and units open in the drawer.
- Enforced by the `design/tokens` lint rule. A `/<org>/dev/ui` catalogue with a screenshot baseline.
- Left out: FormPage and OverviewPage templates (built with the first feature that needs them), a restyle, Storybook and Figma, dark mode, mobile.
