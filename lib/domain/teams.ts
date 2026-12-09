// Simple app › Teams: coverage of company key results by teams, commitments (rhythm), backlog health, lifecycle. Pure rules.
import { TEAM_STAGES, type BacklogLane, type CommitmentStatus, type TeamStage } from "./enums";

export type CovRole = "owner" | "helps";
type Kr = { id: string; objectiveId: string; ownerId: string | null };
type Team = { id: string; leadId: string | null; members: string[]; supports: string[] };
type Ini = { id: string; keyResultId: string | null; ownerId: string | null };

/**
 * A team's role on a company key result: **owner** when the team lead owns it; **helps** when another member owns it,
 * a member owns an initiative or open task that moves it, or one of the team's objectives supports its objective.
 */
export function coverageRole(team: Team, kr: Kr, inis: Ini[], tasks: { ownerId: string | null; initiativeId: string | null; done: boolean }[]): CovRole | null {
  const M = new Set(team.members);
  if (kr.ownerId && kr.ownerId === team.leadId && M.has(kr.ownerId)) return "owner";
  if (kr.ownerId && M.has(kr.ownerId)) return "helps";
  const moving = inis.filter((i) => i.keyResultId === kr.id);
  if (moving.some((i) => i.ownerId && M.has(i.ownerId))) return "helps";
  if (tasks.some((t) => !t.done && t.ownerId && M.has(t.ownerId) && moving.some((i) => i.id === t.initiativeId))) return "helps";
  if (team.supports.includes(kr.objectiveId)) return "helps";
  return null;
}

/** Coverage state of one company key result from the teams' roles. */
export function coverageState(roles: (CovRole | null)[]): "owned" | "shared" | "helpers" | "none" {
  const owners = roles.filter((r) => r === "owner").length;
  return owners === 1 ? "owned" : owners > 1 ? "shared" : roles.some((r) => r === "helps") ? "helpers" : "none";
}

/** Commitments per week: made, kept, renegotiated (healthy), missed, blocked; the kept share counts renegotiated as kept. */
export function rhythm(rows: { week: string; status: CommitmentStatus }[], weeks: string[]) {
  return weeks.map((week) => {
    const L = rows.filter((r) => r.week === week);
    const kept = L.filter((r) => r.status === "kept").length, reneg = L.filter((r) => r.status === "renegotiated").length;
    const closed = L.filter((r) => r.status !== "open").length;
    return { week, made: L.length, kept, renegotiated: reneg, missed: L.filter((r) => r.status === "missed").length, blocked: L.filter((r) => r.status === "blocked").length, open: L.length - closed,
      rate: closed ? Math.round(((kept + reneg) / closed) * 100) : null };
  });
}

/** Kept share over a set of weeks (renegotiated counts as kept); null when nothing was closed. */
export function keptRate(rows: { status: CommitmentStatus }[]) {
  const closed = rows.filter((r) => r.status !== "open");
  return closed.length ? Math.round((closed.filter((r) => r.status === "kept" || r.status === "renegotiated").length / closed.length) * 100) : null;
}

export const NOW_LIMIT = 3;
/** Backlog health: items linked to a key result, items in Now against the limit, items without an owner. */
export function backlogHealth(items: { lane: BacklogLane; keyResultId: string | null; ownerId: string | null }[]) {
  const open = items.filter((i) => i.lane !== "done");
  return { linked: open.filter((i) => i.keyResultId).length, open: open.length, now: open.filter((i) => i.lane === "now").length, overLimit: open.filter((i) => i.lane === "now").length > NOW_LIMIT, noOwner: open.filter((i) => !i.ownerId).length };
}

/** Lifecycle position of a dynamic team (0-based) and days left to its end date. */
export function lifecycle(stage: TeamStage | null, endsOn: string | null, today: string) {
  return { index: stage ? TEAM_STAGES.indexOf(stage) : -1, daysLeft: endsOn ? Math.round((Date.parse(`${endsOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 864e5) : null };
}
