// Permission rules (replace RLS; see docs/decisions.md). Pure functions, called by server actions before writes.
export type Actor = { personId: string; isAdmin: boolean; leadOf: string[] };

export const canManageOrg = (a: Actor) => a.isAdmin;
export const canEditUnit = (a: Actor, unitId: string) => a.isAdmin || a.leadOf.includes(unitId);

/** Objectives, key results and initiatives: owner, unit lead or admin. */
export const canEditPlanItem = (a: Actor, item: { ownerId: string | null; unitId?: string | null }) =>
  a.isAdmin || item.ownerId === a.personId || (!!item.unitId && a.leadOf.includes(item.unitId));
/** Company plan structure (pillars, publish, discard) and the company foundation: admins. */
export const canEditStrategy = (a: Actor) => a.isAdmin;
/** Governance (risks, board packs, investor updates): admins and unit leaders. Committees: admins only. */
export const canEditGovernance = (a: Actor) => a.isAdmin || a.leadOf.length > 0;
/** Tasks: their owner, unit leaders and admins. */
export const canEditTask = (a: Actor, task: { ownerId: string | null }) => a.isAdmin || a.leadOf.length > 0 || task.ownerId === a.personId;

/** Simple app › Teams: members, the team lead and admins write in a team (standup, commitments, backlog, charter). */
export const canWorkInTeam = (a: Actor, unitId: string, isMember: boolean) => a.isAdmin || a.leadOf.includes(unitId) || isMember;
