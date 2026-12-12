import type { Actor } from "./permissions";

/** Admins and the unit's leads; members of the unit too when the org allows it (P13). */
export const canCreateObjective = (a: Actor, unitId: string) => !a.commenter && (a.isAdmin || a.leadOf.includes(unitId) || (!!a.membersCreate && !a.viewer && (a.memberOf ?? []).includes(unitId)));

/** Edit or delete an objective and add, edit or delete its key results: admins, the unit's leads and the objective's owner. */
/** Admins, leads of the unit and above, the owner, the co-owners (F2) and people the owner delegated edit rights to (F13). */
export const canEditObjective = (a: Actor, o: { unitId: string; ownerId: string | null; coOwnerIds?: string[] | null; delegates?: string[] | null }) =>
  !a.viewer && !a.commenter && (a.isAdmin || !!a.ceo || a.leadOf.includes(o.unitId) || (!!o.ownerId && o.ownerId === a.personId) || (!!a.personId && [...(o.coOwnerIds ?? []), ...(o.delegates ?? [])].includes(a.personId)));

/** F13 "Edit objective / KR" and "Delete": whoever may edit the objective, and the key result's owner for their own key result. */
export const canEditKr = (a: Actor, o: Parameters<typeof canEditObjective>[1], kr: { ownerId: string | null }) =>
  canEditObjective(a, o) || (!a.viewer && !a.commenter && !!kr.ownerId && kr.ownerId === a.personId);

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
 * AC20, saved per field: `base` is what the form started from, `current` what is saved now, `next` what the form sends.
 * A field I changed (next ≠ base) takes my value; a field I left alone keeps the saved value, so someone else's change to it
 * survives. A conflict is a field both of us changed to different values: then the save is refused.
 */
export function mergeFields<T extends Record<string, unknown>>(base: Partial<T>, current: Partial<T>, next: T): { merged: T; conflicts: (keyof T)[] } {
  const norm = (v: unknown) => JSON.stringify(Array.isArray(v) ? [...v].sort() : v ?? null);
  const same = (a: unknown, b: unknown) => norm(a) === norm(b);
  const merged = { ...next };
  const conflicts: (keyof T)[] = [];
  for (const k of Object.keys(next) as (keyof T)[]) {
    if (!(k in base) || !(k in current)) continue;
    const mine = !same(base[k], next[k]), theirs = !same(base[k], current[k]);
    if (!mine) merged[k] = current[k] as T[keyof T];
    else if (theirs && !same(current[k], next[k])) conflicts.push(k);
  }
  return { merged, conflicts };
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
