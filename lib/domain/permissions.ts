// Permission rules (SQLite has no RLS). Pure functions, called by server actions before writes.
export type Actor = { personId: string; isAdmin: boolean; leadOf: string[]; /** Board viewer (F13): read-only, company OKRs only. */ viewer?: boolean; /** Units the person is in (F2 "unit only" visibility). */ memberOf?: string[]; /** P13: members may create objectives for their own team. */ membersCreate?: boolean };

/** Organisation settings, units and people: admins. */
export const canManageOrg = (a: Actor) => a.isAdmin;
/** A unit's own details: admins and that unit's leaders. */
export const canEditUnit = (a: Actor, unitId: string) => a.isAdmin || a.leadOf.includes(unitId);

/** Who may check in on a key result: its owner and its contributors. */
export const canCheckIn = (a: Actor, kr: { ownerId: string | null; contributorIds: string[] }) => kr.ownerId === a.personId || kr.contributorIds.includes(a.personId);
