import type { Actor } from "./permissions";

/** New objectives in a unit: admins and that unit's leads. */
export const canCreateObjective = (a: Actor, unitId: string) => a.isAdmin || a.leadOf.includes(unitId);

/** Edit or delete an objective and add, edit or delete its key results: admins, the unit's leads and the objective's owner. */
export const canEditObjective = (a: Actor, o: { unitId: string; ownerId: string | null }) => canCreateObjective(a, o.unitId) || (!!o.ownerId && o.ownerId === a.personId);

/** Units the actor may create objectives in. */
export const creatableUnits = <U extends { id: string }>(a: Actor, units: U[]) => units.filter((u) => canCreateObjective(a, u.id));

/** Contributors to save: no duplicates and never the owner. */
export const cleanContributors = (ids: string[], ownerId: string | null) => [...new Set(ids)].filter((id) => id && id !== ownerId);

/** Contributor changes as rows to add and rows to remove. */
export function contributorDiff(before: string[], after: string[]) {
  return { add: after.filter((id) => !before.includes(id)), remove: before.filter((id) => !after.includes(id)) };
}

/** A key result's target must fit its direction: above the start to increase, below it to decrease (F3). Null = fine, else the string key. */
export function targetError(direction: "increase" | "decrease" | "above" | "below", start: number, target: number): string | null {
  if (direction === "increase" && target <= start) return "okrEdit.err.increase";
  if (direction === "decrease" && target >= start) return "okrEdit.err.decrease";
  return null;
}

/** The baseline (start value) locks at the first check-in (F3, AC4). */
export const baselineLocked = (checkIns: number) => checkIns > 0;
