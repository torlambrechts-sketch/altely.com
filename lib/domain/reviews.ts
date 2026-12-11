// Published reviews and submitted planning sessions (F10, F9; AC24, AC25).
import type { Actor } from "./permissions";

/** Publishing a mid-cycle review: admins and team leads. Board viewers never. */
export const canPublishReview = (a: Actor) => !a.viewer && !a.commenter && (a.isAdmin || a.leadOf.length > 0);
/** The live review draft (and the attention list behind it): everyone but board viewers, who see published reviews only. */
export const canSeeLiveReview = (a: Actor) => !a.viewer;
/** A review worth publishing has at least one line. */
export const reviewIsEmpty = (d: { moved: string[]; atRisk: string[]; decisions: string[] }) => !d.moved.length && !d.atRisk.length && !d.decisions.length;
/** What a submitted session keeps: each idea with its votes and the objective it became (if any), most votes first. */
export function sessionSummary(ideas: { title: string; votes: number; objectiveId: string | null }[]) {
  return [...ideas].sort((a, b) => b.votes - a.votes || a.title.localeCompare(b.title));
}

/** F10: a review moves Draft → Scheduled → Held → Published; a draft may be published straight away. */
export const REVIEW_STATES = ["draft", "scheduled", "held", "published"] as const;
export type ReviewState = (typeof REVIEW_STATES)[number];
const NEXT: Record<ReviewState, ReviewState[]> = { draft: ["scheduled", "published"], scheduled: ["scheduled", "held"], held: ["published"], published: [] };
/** Why the move is not allowed (a string key), or null. Scheduling needs a date that is not in the past. */
export function reviewMoveError(from: ReviewState, to: ReviewState, o: { on?: string | null; today: string } = { today: "" }): string | null {
  if (!NEXT[from].includes(to)) return "review.err.state";
  if (to === "scheduled" && (!o.on || !/^\d{4}-\d{2}-\d{2}$/.test(o.on) || o.on < o.today)) return "review.err.date";
  return null;
}
/** F10: who sees a review: board viewers only published ones. */
export const canSeeReview = (a: Actor, state: ReviewState) => state === "published" || !a.viewer;
/** F10: each decision with its owner, due date and Open/Done (missing items are Open with no owner). */
export function decisionItems(decisions: string[], items: { ownerId: string | null; dueOn: string | null; done: boolean }[]) {
  return decisions.map((text, i) => ({ text, ownerId: items[i]?.ownerId ?? null, dueOn: items[i]?.dueOn ?? null, done: items[i]?.done ?? false }));
}

/** F10: a scheduled review is reminded about the day before (UTC). */
export const reviewReminderDue = (on: string | null | undefined, now: Date) => !!on && on === new Date(now.getTime() + 864e5).toISOString().slice(0, 10);

/** F10 live review: leads and admins, or the scribe, run the shared agenda timer. */
export const canRunReviewTimer = (actor: Parameters<typeof canPublishReview>[0], meId: string, scribeId: string | null | undefined) => canPublishReview(actor) || (!!scribeId && scribeId === meId);
