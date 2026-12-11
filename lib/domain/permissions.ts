// Permission rules (SQLite has no RLS). Pure functions, called by server actions before writes.
export type Actor = { personId: string; isAdmin: boolean; leadOf: string[]; /** Board viewer (F13): read-only, company OKRs only. */ viewer?: boolean; /** Commenter (F13): sees what members see, comments and suggests, changes nothing. */ commenter?: boolean; /** Units the person is in (F2 "unit only" visibility). */ memberOf?: string[]; /** P13: members may create objectives for their own team. */ membersCreate?: boolean };

/** Organisation settings, units and people: admins. */
export const canManageOrg = (a: Actor) => a.isAdmin;
/** A unit's own details: admins and that unit's leaders. */
export const canEditUnit = (a: Actor, unitId: string) => a.isAdmin || a.leadOf.includes(unitId);

/** Who may check in on a key result: its owner and its contributors. */
export const canCheckIn = (a: Actor, kr: { ownerId: string | null; contributorIds: string[] }) => !a.viewer && !a.commenter && (kr.ownerId === a.personId || kr.contributorIds.includes(a.personId));

/** F13: a person's access has ended when the day after `until` has started (admins never lose access). */
export const accessEnded = (until: string | null | undefined, today: string, isAdmin = false) => !isAdmin && !!until && today > until;
/** F13: read-only people (board viewers and commenters) never change values. */
export const readOnly = (a: Actor) => !!a.viewer || !!a.commenter;
/** F18: everyone who can see an item may comment, reply, react and give kudos on it; board viewers only read. */
export const canDiscuss = (a: Actor) => !a.viewer;

