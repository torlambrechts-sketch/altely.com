// Visibility and trash (F13, F2): who sees an objective, the board viewer's company-only view, and the 30-day trash.
import type { Actor } from "./permissions";
import { ancestors } from "./approval";
import { canEditObjective } from "./okrEdit";

type U = { id: string; parentId: string | null };
type O = { unitId: string; ownerId: string | null; visibility?: string | null; deletedAt?: Date | null; /** F13: shared with these people. */ sharedWith?: string[] | null };
export const TRASH_DAYS = 30;
const DAY = 86_400_000;

/** Leads of the unit or a unit above, and admins. */
const leadsIt = (a: Actor, unitId: string, units: U[]) => a.isAdmin || [unitId, ...ancestors(units, unitId)].some((id) => a.leadOf.includes(id));

/**
 * Whether the actor sees an objective: never once it is in the trash; board viewers only public company (top unit) objectives;
 * "unit only" ones the people in that unit or a unit under it, plus the owner, leads of the unit or above and admins (F2);
 * private ones only the owner, leads of the unit or above, and admins (AC15, AC24); people it is shared with see it too (F13).
 */
export function canSeeObjective(a: Actor, o: O, units: U[]): boolean {
  if (o.deletedAt) return false;
  if (a.viewer) return (o.visibility ?? "public") === "public" && !units.find((u) => u.id === o.unitId)?.parentId && units.some((u) => u.id === o.unitId);
  if ((o.sharedWith ?? []).includes(a.personId)) return true;
  if (o.visibility === "private") return o.ownerId === a.personId || leadsIt(a, o.unitId, units);
  if (o.visibility === "unit") return o.ownerId === a.personId || leadsIt(a, o.unitId, units) || (a.memberOf ?? []).some((m) => m === o.unitId || ancestors(units, m).includes(o.unitId));
  return true;
}

/** Still restorable: deleted within the last 30 days. */
export const inTrash = (deletedAt: Date | null | undefined, now: Date) => !!deletedAt && now.getTime() - deletedAt.getTime() <= TRASH_DAYS * DAY;
/** Days left before an item in the trash is purged (0 = today). */
export const daysLeft = (deletedAt: Date, now: Date) => Math.max(0, TRASH_DAYS - Math.floor((now.getTime() - deletedAt.getTime()) / DAY));
/** Restore: whoever may edit the objective. */
export const canRestore = (a: Actor, o: O) => canEditObjective(a, o);
/** A private objective needs a reason. */
export const privateError = (v: { visibility: string; privateReason: string }) => (v.visibility === "private" && !v.privateReason.trim() ? "visibility.err.reason" : null);
