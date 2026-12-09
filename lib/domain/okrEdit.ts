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
