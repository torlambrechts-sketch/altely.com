import type { Actor } from "./permissions";

/** Admins and the unit's leads; members of the unit too when the org allows it (P13). */
export const canCreateObjective = (a: Actor, unitId: string) => !a.commenter && (a.isAdmin || a.leadOf.includes(unitId) || (!!a.membersCreate && !a.viewer && (a.memberOf ?? []).includes(unitId)));

/** Edit or delete an objective and add, edit or delete its key results: admins, the unit's leads and the objective's owner. */
/** Admins, leads of the unit and above, the owner, the co-owners (F2) and people the owner delegated edit rights to (F13). */
export const canEditObjective = (a: Actor, o: { unitId: string; ownerId: string | null; coOwnerIds?: string[] | null; delegates?: string[] | null }) =>
  !a.viewer && !a.commenter && (a.isAdmin || a.leadOf.includes(o.unitId) || (!!o.ownerId && o.ownerId === a.personId) || (!!a.personId && [...(o.coOwnerIds ?? []), ...(o.delegates ?? [])].includes(a.personId)));

/** F13: the owner, the unit's leads and admins share an objective with people and delegate edit rights (not co-owners or delegates). */
export const canShareObjective = (a: Actor, o: { unitId: string; ownerId: string | null }) => !a.viewer && !a.commenter && (a.isAdmin || a.leadOf.includes(o.unitId) || (!!o.ownerId && o.ownerId === a.personId));

/** Units the actor may create objectives in. */
export const creatableUnits = <U extends { id: string }>(a: Actor, units: U[]) => units.filter((u) => canCreateObjective(a, u.id));

/** Contributors to save: no duplicates and never the owner. */
export const cleanContributors = (ids: string[], ownerId: string | null) => [...new Set(ids)].filter((id) => id && id !== ownerId);

/** Contributor changes as rows to add and rows to remove. */
export function contributorDiff(before: string[], after: string[]) {
  return { add: after.filter((id) => !before.includes(id)), remove: before.filter((id) => !after.includes(id)) };
}

/** A key result's target must fit its direction: above the start to increase, below it to decrease (F3). Null = fine, else the string key. */
export function targetError(direction: "increase" | "decrease" | "above" | "below" | "between", start: number, target: number): string | null {
  if (direction === "between" && target <= start) return "okrEdit.err.range";
  if (direction === "increase" && target <= start) return "okrEdit.err.increase";
  if (direction === "decrease" && target >= start) return "okrEdit.err.decrease";
  return null;
}

/** The baseline (start value) locks at the first check-in (F3, AC4). */
export const baselineLocked = (checkIns: number) => checkIns > 0;

/**
 * AC20 for key results: the fields someone else changed since this form was opened (the saved value differs from the
 * one the form started from) that this save would overwrite with something different. Empty means safe to save.
 */
export function overwrites<T extends Record<string, unknown>>(base: Partial<T>, current: T, next: Partial<T>): (keyof T)[] {
  const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  return (Object.keys(base) as (keyof T)[]).filter((k) => k in current && !same(base[k], current[k]) && !same(current[k], next[k]));
}

/**
 * Slice 58b: the live line under the new key result form, e.g. "€1.6m → €4.2m · expected €3.3m by week 10".
 * The expected value is a straight line from the baseline on the period's first day to the target on its last;
 * only for "increase" and "decrease" key results inside a period that has started.
 */
export function krPreview(x: { start: number; target: number; direction: string; startOn?: string; endOn?: string; today: string }): { expected: number | null; week: number | null } {
  if (!x.startOn || !x.endOn || !Number.isFinite(x.start) || !Number.isFinite(x.target) || (x.direction !== "increase" && x.direction !== "decrease")) return { expected: null, week: null };
  const day = 86_400_000;
  const s = Date.parse(x.startOn), e = Date.parse(x.endOn), t = Date.parse(x.today);
  if (!(e > s) || t < s) return { expected: null, week: null };
  const f = Math.min(1, (t - s) / (e - s));
  return { expected: x.start + (x.target - x.start) * f, week: Math.floor((Math.min(t, e) - s) / (7 * day)) + 1 };
}
