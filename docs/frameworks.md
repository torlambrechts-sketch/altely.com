# Settings › Frameworks and Compare frameworks

The chosen designs are in `reference/mockups/frameworks/`:

| Mockup | What it shows |
|---|---|
| `FW01-betelos-small.png` … `FW06-opp-small.png` | Settings › Frameworks, one per framework, at normal size |
| `FW01-betelos-large.png` … `FW06-opp-large.png` | The same pages at double size |
| `FW00.png` | Compare frameworks: how the six frameworks line up, and the "Differences at a glance" table |
| `FWC7-wheel.png` | Compare › Wheel |
| `FWC3-rhythm.png` | Compare › Rhythm (rhythm wheel) |
| `FWC4-flow.png` | Compare › Data flow |

This pull request contains working code for all of it. This document is the spec and the list of what is still left.

## The six frameworks (data)

`framework_packs` (one row per framework, seeded from `db/seed/frameworks.json`) now has:

| Column | Meaning |
|---|---|
| `levels` | Level → [singular, plural] for ambition, pillar, obj, kr, ini, task and kpi (existing column) |
| `hide` | Levels that are not shown in the cascade and are kept as tags: OKR `["pillar"]`, OGSM `["obj"]`, Weekly OS `["pillar"]` |
| `grouping` | `pillar`, or `perspective` (Balanced Scorecard: four perspectives) |
| `cadence` | How often the scorecard is checked: `Monthly` or `Weekly` |
| `rhythm` | Meeting templates the framework adds when applied: name, cadence, minutes and agenda (title, minutes) |
| `extras` | Lines for "What is added" |
| `best_for`, `foundation`, `after_apply`, `summary`, `unique_points` | Copy for the Compare page |

- **Migration:** `db/migrations/0015_frameworks_compare.sql`.
- **New frameworks:** `os` (Weekly operating system) and `opp` (One-page growth plan), added to `FRAMEWORKS` in `lib/domain/enums.ts`.
- **Rules:** pure functions in `lib/domain/frameworks.ts`, tested in `lib/domain/frameworks.test.ts`.
- **Wheel geometry:** `lib/domain/radial.ts`.

The rules:

- **Renamed:** a level counts as renamed when its name differs from the Betelos name. The pillar level also counts as renamed when the plan is grouped by perspective.
- **Meeting hours a month:** daily × 21, weekly × 52/12, monthly × 1, quarterly × ⅓.
- **Where items land (Data flow):** each level is one of:
  - same name
  - renamed
  - tags (a hidden level)
  - folded (OGSM objectives fold into strategies)
  - regrouped (Balanced Scorecard pillars become 4 perspectives)

  Nothing is deleted.
- **Items to review:** the items on hidden levels, plus every objective when grouping by perspective (each needs a perspective).

## Settings › Frameworks (`/[org]/settings/frameworks?preview=<key>`)

- **Heading actions:** a **Compare frameworks** button. When previewing a framework other than the active one, an **Apply <name>** button as well.
- **Overview** (`PageHeader overview`, box key `fw-connects`, double size allowed). Content: `components/betelos/frameworks/FrameworkOverview.tsx`.
  - **Normal size:** the framework's description, then its chain of levels with item counts. Hidden levels are dashed boxes. When a level is renamed, its Betelos name sits above the new name. The scorecard is shown alongside the chain. For Balanced Scorecard, four perspective lanes. On the right: **What changes** (renamed and hidden levels) and **What is added** (meetings and extras).
  - **Double size** (`OverviewMore`): **Where you will see it** (Plan, Strategy tree, Check-ins, Health, Meetings, Foundation), **Rhythm** (each meeting with its agenda as proportional bars), **Your data** (what is kept and what needs mapping) and the **Apply** button.
- **Six framework cards** (`CardGrid` with `cols={6}` and `selected`). Clicking a card previews that framework, using a link to `?preview=`.
- **Names and levels** (`ContentBox` + `DataTable`): Betelos level → new name, with a "Renamed" tag and the item count.
- **Apply** calls `applyFramework`. That sets the level names (as before) and now also adds the framework's meeting templates the org does not have yet, matched by name (`lib/db/framework.ts`). The toast has Undo, which switches the framework back. Meeting templates are kept.

## Compare frameworks (`/[org]/settings/frameworks/compare?view=table|wheel|rhythm|flow`)

- **Overview** (box key `fw-lineup`): **How the six frameworks line up**, built in `FrameworkLineup`. Levels are rows, frameworks are columns. Yellow outline = different from Betelos, dashed = hidden. The last row lists the meetings each framework adds.
- **One content box with the shared ViewSwitch.** Switching views is instant, and the URL keeps `?view=`. The four views:
  - **Table:** "Differences at a glance" (`DataTable`). Values the same as Betelos are grey; different values are bold.
  - **Wheel** (`charts/FrameworkWheel.tsx`): one slice per framework and one coloured ring per level, with names bent along the arcs. Renamed levels are bold with a dot; hidden levels are hatched. The navy outer band holds the name, scorecard and meeting hours.
  - **Rhythm** (`charts/RhythmWheel.tsx`): rings by cadence, from daily inside to quarterly outside. Each meeting is a dot sized by its length; each scorecard is a square. A pill shows each framework's meeting hours a month.
  - **Data flow** (`charts/FrameworkFlow.tsx`): one card per framework. Bands go from Northwind's items in Betelos to where they land, with band height = number of items.

**Colours** are tokens in `app/tokens.css`:
- `--fw-<key>`: one per framework
- `--fw-ring-<level>`: the wheel's level rings
- `--fw-renamed*`: renamed levels
- `--fw-flow-*`: data flow bands

**All text** is in `ui_strings` (`fw.*`, `fwc.*` in `db/seed/product.ts`). Framework names and copy are in the packs.

## Acceptance tests

`e2e/frameworks.spec.ts`. All five pass. They save screenshots to `e2e/screenshots/frameworks-*.png` and `compare-*.png`.

1. Six cards. Previewing OKR shows Theme hidden, Mission renamed, the weekly check-in and an Apply button.
2. Double size shows the Weekly OS rhythm with both meetings.
3. Balanced Scorecard shows the four perspective lanes.
4. The line-up marks OGSM objectives as hidden and Weekly OS "To-do" as renamed. The table says "Nothing (themes as tags)".
5. Wheel: OKR's pillar ring is hatched. Rhythm: One-page plan has 3 meetings. Data flow: 5 cards, and OGSM objectives are "folded".

## Left to do (next pull request)

1. **Hidden levels in the app.** When the active framework hides a level, Plan, Strategy tree and Map must skip it and show those items as tags on the level below. Today only Settings and Compare show it.
2. **Balanced Scorecard mapping.** After applying Balanced Scorecard, ask the user to give each objective a perspective. This needs a `perspective` field on objectives and a short mapping step. Until every objective has one, the overview's "Your data" warning stays.
3. **Scorecard cadence.** Use `framework_packs.cadence` for the scorecard reminder in Health: weekly or monthly.
4. **Mockup extras not built yet:** the OGSM one-page grid and the Weekly OS / One-page plan timelines inside the overview, and the "Rename a level" button. These are illustrations in the mockups. Build them only if Tor asks.
5. **Settings tabs** do not highlight "Frameworks" on the compare page. Make the tab match the route prefix.
