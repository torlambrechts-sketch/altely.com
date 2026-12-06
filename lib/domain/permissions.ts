// Permission rules (replace RLS; see docs/decisions.md). Pure functions, called by server actions before writes.
export type Actor = { personId: string; isAdmin: boolean; leadOf: string[] };

export const canManageOrg = (a: Actor) => a.isAdmin;
export const canEditUnit = (a: Actor, unitId: string) => a.isAdmin || a.leadOf.includes(unitId);
