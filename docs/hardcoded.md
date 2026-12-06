# Hard-coded values

All data in Betelos is database driven. Anything that is hard-coded for now is listed here with where it lives and how to remove it. Add a row in the same commit that introduces it; delete the row when it is gone.

| What | Where | Why | How to remove |
| --- | --- | --- | --- |
| Design tokens (colours, type, radius) | `app/tokens.css` | Allowed by design: the design system | — (per-org theming later: `orgs.settings.color`) |
| Fixed enums: unit types, member roles, statuses | `lib/domain/enums.ts` | Domain vocabulary the code branches on; labels come from `orgs.terms` | — |
| Rail modules and their pages (navigation) | `lib/nav.ts` | Routes are code; labels may become org terms | Move labels to `orgs.terms` when renaming is needed |
| Product name "Betelos" | `NEXT_PUBLIC_APP_NAME` env / `lib/config.ts` | Open decision: name may change | — (single config value by design) |
