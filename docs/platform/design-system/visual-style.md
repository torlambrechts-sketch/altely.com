<!-- Generated from the Altely OKR spec document; edit the document, not this file. -->

# Visual style

The OKR feature uses the existing Altely system unchanged: navy on light grey, Source Sans 3, 8 px controls and 12 px boxes. All values below come from `app/tokens.css` and `components/betelos` in the repo; nothing new is introduced. The wireframes in this spec are drawn at about 80% of the real type size so whole pages fit.

![Altely style sheet for the OKR feature](../../../public/specs/okr/style-sheet.png)

## Logo and brand colour

The logo is the **peak mark**: an A drawn as a summit in one round-ended line, with a dot inside for the target. On light backgrounds and in the white rail tile the line is navy (#0000a0) and the dot accent hover (#1a1ab8); on navy the line is white and the dot sky (#a9cbf2). The wordmark sets **Altely** in Source Sans 3 Bold beside the mark. Colours are unchanged from the app tokens.

![Altely logo and colour board](../../../public/specs/okr/brand-board.png)

## Colour tokens

| Token | Value | Used for |
| --- | --- | --- |
| `--accent` | #0000a0 | Icon rail, primary buttons, active tab text, active view, links, progress fill |
| `--accent-hover` | #1a1ab8 | Hover on rail icons and primary buttons |
| `--selected` | #e5e8ff | Active rail item, focus ring, selected rows, outline-button hover |
| `--page` | #f4f6fb | App background behind content boxes |
| `--surface` | #ffffff | Content boxes, top bar, side panel, modal |
| `--soft` | #edeff4 | Sub-tab track, skeletons, hover on icon buttons |
| `--fg` / `--fg-2` / `--fg-muted` | #14142b / #2e2e45 / #46465a | Text, secondary text, labels and table headers |
| `--line` / `--line-subtle` / `--line-input` | #e3e5ec / #edeff4 / #bfc3d1 | Box borders, row dividers, input borders |
| `--on-accent-soft` | #d6dbff | Retired: there are no navy boxes; remove from the tokens |
| `--danger` | #dc2645 | Delete buttons, alert badges on the rail |
| `--scrim` | rgb(11 16 53 / 0.45) | Behind drawers and modals |

## Status, units and charts

| Element | Tokens | Rule |
| --- | --- | --- |
| Status pill | `--st-on/risk/off/done/ns` (bg, text, dot) | Rounded-full pill, 8 px dot + semibold word; never colour alone |
| On track / At risk / Off track | #e3f5ec·#0e5e39 / #fff3dc·#8a4b07 / #fde7ea·#9f1d33 | Same words and colours in lists, drawers, reports and digests |
| Status on the navy box | `--ov-ok` #86efac, `--ov-warn` #facc15, `--ov-off` #f59e9e | Retired with the navy box; remove from the tokens |
| Unit tag | `--unit-company/department/team` | Uppercase 12 px 800 tag: amber company, navy department, green team |
| Progress bar | `--track` + `--accent` | 6 px, fully rounded |
| Charts | `--chart-bar` #a9cbf2, `--chart-bar-now` #0000a0, `--chart-ideal` #94a3b8, `--chart-axis` #e3e5ec | Expected line dashed in ideal grey; the current period in navy |

## Type

| Style | Size / line | Weight | Used for |
| --- | --- | --- | --- |
| 2xl | 40 / 48 | 700 | Hero numbers |
| xl | 28 / 36 | 700 | Page title (PageHeader), overview numbers |
| lg | 20 / 28 | 700 | Side panel and modal titles |
| base | 16 / 24 | 400 | Body, inputs |
| sm | 14 / 20 | 400–700 | Tables, buttons, labels, page tabs (700, uppercase, letter-spaced) |
| xs kicker | 12 / 16 | 800, uppercase | Kicker above titles, in the --kicker token (#1F3FD1; add it to the tokens) (organisation · cycle · week) |

Font: Source Sans 3 (variable). English only, desktop only, minimum width 1280 px.

## Shape, spacing and depth

| Token | Value | Used for |
| --- | --- | --- |
| `rounded-control` | 8 px | Buttons, inputs, selects, rail items |
| `rounded-box` | 12 px | Content boxes, summary strip, cards, rail icons |
| `rounded-panel` | 16 px | Modals |
| Spacing | 4 px grid (steps 1, 2, 3, 4, 6, 8, 12) | All padding and gaps |
| `shadow-box` | 0 1 2 rgb(20 20 43 / 0.04) | Content boxes |
| `shadow-pop` | 0 12 32 rgb(20 20 43 / 0.16) | Drawers, modals, popovers |

## Layout

| Region | Size | Detail |
| --- | --- | --- |
| Icon rail | 72 px | Navy; white tile with the peak mark; 44 px icon buttons; active module = white tile with navy icon; Settings at the bottom; red alert badges |
| Section sidebar (removed) | — | Removed to match the design: a module's pages are the page tabs under the top bar |
| Top bar | 72 px | Collapse button, breadcrumb “Altely / Module / Page”, Ask Altely and organisation buttons (navy outline, radius 10), person avatar. The cycle and team pickers sit in the page header |
| Page tabs | under the top bar | Uppercase 14 px bold, about 24 px apart, 3 px navy underline on the active tab; one row per module (OKRs: Overview · List · Alignment · Check-ins · Planning · Reviews · Reports · Library) |
| Content | Full width, with side room | Scales to fill the window right of the icon rail at every screen size, with room kept on both sides: 48 px side padding from 1440 px wide, 32 px from 1024 px, 16 px below. No fixed maximum width: tables, boards and timelines stretch with the window; running text (descriptions, comments) keeps a readable line of about 80 characters. Page background #F4F6FB. PageHeader: kicker in blue #1F3FD1 (organisation · cycle · week), title 28 px bold, help, actions; then content boxes. |
| Side panel | 600 px (--size-drawer) | Floating card 12 px from the window edges, radius 16, shadow; context line and title; previous, next, expand and close buttons; footer actions |
| Modal | 560 px | 64 px from the top, radius 16, header and footer rules |
