// Published reviews and submitted planning sessions (F10, F9; AC24, AC25).
import type { Actor } from "./permissions";

/** Publishing a mid-cycle review: admins and team leads. Board viewers never. */
export const canPublishReview = (a: Actor) => !a.viewer && (a.isAdmin || a.leadOf.length > 0);
/** The live review draft (and the attention list behind it): everyone but board viewers, who see published reviews only. */
export const canSeeLiveReview = (a: Actor) => !a.viewer;
/** A review worth publishing has at least one line. */
export const reviewIsEmpty = (d: { moved: string[]; atRisk: string[]; decisions: string[] }) => !d.moved.length && !d.atRisk.length && !d.decisions.length;
/** What a submitted session keeps: each idea with its votes and the objective it became (if any), most votes first. */
export function sessionSummary(ideas: { title: string; votes: number; objectiveId: string | null }[]) {
  return [...ideas].sort((a, b) => b.votes - a.votes || a.title.localeCompare(b.title));
}
