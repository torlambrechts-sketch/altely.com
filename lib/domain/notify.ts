// Notifications (F12): who gets told what, and what can be muted. Pure functions.
import { NOTIFY_KINDS, type NotifyKind, type CheckinStatus } from "./enums";
import { addWeeks, type Kr, type CheckIn } from "./okr";

/** Every trigger can be muted except asks addressed to you. */
export const MUTABLE: NotifyKind[] = NOTIFY_KINDS.filter((k) => k !== "ask");
export const isMuted = (kind: NotifyKind, muted: string[]) => kind !== "ask" && muted.includes(kind);

/** Reminders go out on weekdays only. 0 = Sunday … 6 = Saturday. */
export const isWeekday = (day: number) => day >= 1 && day <= 5;

const owners = (krs: Kr[]) => [...new Set(krs.map((k) => k.ownerId).filter((x): x is string => !!x))];
const checkedIn = (k: Kr, cis: CheckIn[], week: string) => cis.some((c) => c.keyResultId === k.id && c.week === week);

/** Friday: each owner with key results not checked in this week, and which ones. */
export function dueReminders(krs: Kr[], cis: CheckIn[], week: string): { personId: string; krs: Kr[] }[] {
  return owners(krs).map((p) => ({ personId: p, krs: krs.filter((k) => k.ownerId === p && !checkedIn(k, cis, week)) })).filter((x) => x.krs.length);
}

/**
 * The day after the check-in day: key results whose owner missed `missedWeek` (see `missedWeekOf`). `twice` = also missed the
 * week before; then the unit's lead is told too. Key results created after that week are not counted.
 */
export function missedReminders(krs: (Kr & { createdWeek?: string })[], cis: CheckIn[], missedWeek: string) {
  const last = missedWeek, before = addWeeks(missedWeek, -1);
  return krs.filter((k) => k.ownerId && (!k.createdWeek || k.createdWeek <= last) && !checkedIn(k, cis, last))
    .map((k) => ({ kr: k, twice: (!k.createdWeek || k.createdWeek <= before) && !checkedIn(k, cis, before) }));
}

/** A status change worth telling: into at risk or off track from something better (or nothing). */
export function worsened(before: CheckinStatus | null, after: CheckinStatus): boolean {
  const rank = { on_track: 0, at_risk: 1, off_track: 2 } as const;
  return after !== "on_track" && (before === null ? true : rank[after] > rank[before]);
}

/** F12 inbox grouped by object: the item a notification is about, from its link (`open=kr:<id>`, `obj:`, `init:`), else null. */
export function subjectOf(link: string): { kind: "kr" | "obj" | "init"; id: string } | null {
  const m = /[?&]open=(kr|obj|init):([^&]+)/.exec(link);
  return m ? { kind: m[1] as "kr" | "obj" | "init", id: decodeURIComponent(m[2]!) } : null;
}
