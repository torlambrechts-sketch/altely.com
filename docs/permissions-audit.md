# Permissions and tenant-isolation audit (wave 9)

SQLite has no row-level security, so isolation and permissions live in code (CLAUDE.md). This audit covered every exported server action in `lib/db/*Actions.ts` and `lib/db/actions.ts`, and every `update`/`delete` in `lib/db`.

## How access works
- **Who you are:** `getCtx(slug)`: a private org requires a signed-in user who is a person in that org (`people.user_id`). The demo org is open; `signInAs` only works there.
- **What you may change:** pure rules in `lib/domain/permissions.ts` (unit-tested in `permissions.test.ts`):

| Rule | Who | Used by |
|---|---|---|
| `canManageOrg` | admins | units, users, roles, CSV import, committees, data sources, plan choice, onboarding |
| `canEditStrategy` | admins | foundation, pillars, framework, plan publish/discard, plan import |
| plan item owner check (`mayEdit`) | admins, the item's owner | objectives, key results, initiatives, check-ins |
| `canEditUnit` | admins, that unit's leaders | department foundation, charter, department objectives |
| `canEditGovernance` | admins, unit leaders | risks, board packs, investor updates, portfolio moves |
| `canEditTask` | admins, unit leaders, the task's owner | edit or delete a task (**added in this audit**) |
| team check (`myTeam`) | the person and their manager | personal goals |
| self | everyone | notification settings, My week planning, votes, marking a pack read (directors only) |

Collaborative by design (any member of the org): meeting notes and status, actions, issues (raise, rank, vote, solve), comments, shout-outs, draft company templates (publishing them is admins only).

## Tenant isolation
- Every read goes through `lib/db` helpers that filter on `org_id`. Every write by id first reads the row with `org_id` and `id`, or goes through `writeWithEvents`, which always filters on `org_id`.
- Updates without an `org_id` filter in `lib/db` all act on an id that was read with an org filter in the same action (members of a person, the live plan version, a department foundation).
- **Fixed in this audit: undo tokens.** Undo tokens travel through the browser. They are now signed (HMAC-SHA256, `lib/db/undoToken.ts`, secret `UNDO_SECRET`), and `undo()` ignores any token this server did not issue. Before, a crafted token could replay arbitrary operations inside the user's own org and skip the permission checks above.
- Every input is parsed with Zod; CSV and spreadsheet imports are size-limited.

## Not covered
- Microsoft sign-in (skipped for the MVP).
- Guests (external board members) are a later feature (handover).
