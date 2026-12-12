// Follow-ups on key results: who may add, accept and finish them, and what is overdue.
import type { Actor } from "./permissions";
import type { FollowUpKind, FollowUpStatus } from "./enums";

export type FollowUp = { kind: FollowUpKind; status: FollowUpStatus; ownerId: string | null; toUnitId: string | null; dueOn: string; /** F19: an ask to one person. */ toPersonId?: string | null };
type KrPeople = { ownerId: string | null; contributorIds: string[] };

/** The key result's owner and contributors add actions and asks. */
export const canAddFollowUp = (a: Actor, kr: KrPeople) => kr.ownerId === a.personId || kr.contributorIds.includes(a.personId);

/** Someone in the asked team (member or lead) accepts an open ask. */
export const canAccept = (f: FollowUp, myUnitIds: string[]) => f.kind === "ask" && f.status === "open" && !!f.toUnitId && myUnitIds.includes(f.toUnitId);

/** Someone in the asked team declines an open or accepted ask, with a reason (AC10). */
export const canDecline = (f: FollowUp, myUnitIds: string[]) => f.kind === "ask" && (f.status === "open" || f.status === "accepted") && !!f.toUnitId && myUnitIds.includes(f.toUnitId);

/** Closed: done or declined. */
export const isClosed = (f: Pick<FollowUp, "status">) => f.status === "done" || f.status === "declined";

/** A declined ask raises the asking key result's risk flag (AC10). */
export const riskFlag = (items: Pick<FollowUp, "kind" | "status">[]) => items.some((f) => f.kind === "ask" && f.status === "declined");

/** An action is finished by its owner or the key result's owner; an ask by someone in the asked team. */
export function canFinish(a: Actor, f: FollowUp, kr: KrPeople, myUnitIds: string[]): boolean {
  if (isClosed(f)) return false;
  if (f.kind === "action") return f.ownerId === a.personId || kr.ownerId === a.personId;
  return !!f.toUnitId && myUnitIds.includes(f.toUnitId);
}

/** Past its due day and not done. `today` is YYYY-MM-DD. */
export const isOverdue = (f: Pick<FollowUp, "status" | "dueOn">, today: string) => !isClosed(f) && f.dueOn < today;

/** "2 asks · 1 action" for open items, and whether any is overdue. */
export function followUpSummary(items: FollowUp[], today: string) {
  const open = items.filter((f) => !isClosed(f));
  return { asks: open.filter((f) => f.kind === "ask").length, actions: open.filter((f) => f.kind === "action").length, overdue: open.some((f) => isOverdue(f, today)) };
}

/** Why a follow-up is on my list: an action I own, an ask to one of my teams, or an ask I sent. `null` = not mine (or done). */
export function whyMine(f: FollowUp, me: string, myUnitIds: string[]): "action" | "toUs" | "sent" | null {
  if (f.status === "done") return null;
  if (f.status === "declined") return f.ownerId === me ? "sent" : null;
  if (f.kind === "action") return f.ownerId === me ? "action" : null;
  if ((f.toUnitId && myUnitIds.includes(f.toUnitId)) || (!!f.toPersonId && f.toPersonId === me)) return "toUs";
  return f.ownerId === me ? "sent" : null;
}

/** List order: open before done, overdue first, then by due day. */
export function followOrder(today: string) {
  return (a: Pick<FollowUp, "status" | "dueOn">, b: Pick<FollowUp, "status" | "dueOn">) =>
    Number(isClosed(a)) - Number(isClosed(b)) || Number(isOverdue(b, today)) - Number(isOverdue(a, today)) || a.dueOn.localeCompare(b.dueOn);
}
