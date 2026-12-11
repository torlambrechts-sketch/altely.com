import type { Actor } from "./permissions";

/** Team planning session (F9, P14, UF11): ideas, dot voting and the confidence poll. */
export const VOTES_PER_PERSON = 3;
export const TOP_IDEAS = 3;
/** A spread wider than this between the lowest and highest confidence vote prompts a discussion. */
export const WIDE_SPREAD = 4;

/** Who takes part: members of the unit, its leads (and leads above it) and admins. */
export const canJoinSession = (a: Actor, unitId: string, memberOf: string[], ancestors: string[]) =>
  a.isAdmin || memberOf.includes(unitId) || [unitId, ...ancestors].some((id) => a.leadOf.includes(id));

/** Can this person add a vote? Not twice on the same idea, and at most 3 in the session. */
export const voteError = (mine: number, already: boolean) => (already ? "session.err.voted" : mine >= VOTES_PER_PERSON ? "session.err.noVotes" : null);

/** Ideas by votes (most first), ties by age (oldest first); the top 3 that are not yet objectives are the picks. */
export function rankIdeas<I extends { votes: number; createdAt: Date; objectiveId: string | null }>(ideas: I[]): (I & { top: boolean })[] {
  const sorted = [...ideas].sort((a, b) => b.votes - a.votes || a.createdAt.getTime() - b.createdAt.getTime());
  return sorted.map((x, i) => ({ ...x, top: i < TOP_IDEAS && x.votes > 0 }));
}

/** The confidence poll on one target: count, average, spread and whether it needs a discussion. */
export function pollSummary(values: number[]) {
  if (!values.length) return { n: 0, avg: null as number | null, min: null as number | null, max: null as number | null, spread: 0, wide: false };
  const min = Math.min(...values), max = Math.max(...values);
  return { n: values.length, avg: Math.round((values.reduce((s, v) => s + v, 0) / values.length) * 10) / 10, min, max, spread: max - min, wide: max - min > WIDE_SPREAD };
}

/** Hours a person gives to OKR work per week when planning capacity (P14); the rest is run-the-business work. */
export const OKR_HOURS_PER_WEEK = 8;

/** P14 capacity check: planned initiative hours against the team's capacity for the period; amber above 85 %, red above 100 %. */
export function capacityCheck(planned: number, people: number, weeks: number, perWeek = OKR_HOURS_PER_WEEK): { planned: number; capacity: number; pct: number; tone: "on" | "risk" | "off" } {
  const capacity = Math.max(0, people * weeks * perWeek);
  const pct = capacity ? Math.round((planned / capacity) * 100) : planned ? 999 : 0;
  return { planned: Math.round(planned), capacity, pct, tone: pct > 100 ? "off" : pct > 85 ? "risk" : "on" };
}

/** P14: merging a duplicate idea: its votes move to the kept idea, except from people who already voted there (that vote is handed back). */
export function mergeVotes<V extends { id: string; personId: string }>(fromVotes: V[], intoVoters: string[]): { move: string[]; drop: string[] } {
  const has = new Set(intoVoters);
  return { move: fromVotes.filter((v) => !has.has(v.personId)).map((v) => v.id), drop: fromVotes.filter((v) => has.has(v.personId)).map((v) => v.id) };
}
