// Planning and approval (F9): who reviews an objective, what blocks sending it to review, and the next state.
import type { Actor } from "./permissions";
import type { ApprovalState } from "./enums";

export type Blocker = "noSupports" | "noKrs" | "sameTarget" | "noWork";
type U = { id: string; parentId: string | null };

/** Why an objective cannot be sent to review (AC2, AC3): a team objective needs a supports link, and key results with a target that differs from the start. */
export function sendBlockers(o: { top: boolean; supportsKrId: string | null; pillarId?: string | null; krs: { startValue: number; target: number; linked?: boolean }[] }): Blocker[] {
  const out: Blocker[] = [];
  if (!o.top && !o.supportsKrId) out.push("noSupports");
  if (!o.krs.length) out.push("noKrs");
  if (o.krs.some((k) => k.target === k.startValue)) out.push("sameTarget");
  // AC3: each key result needs a linked initiative, unless the objective is linked to a strategic priority (pillar).
  // A supports link does not count: every team objective has one (AC2), so it would never apply to teams.
  if (!o.pillarId && o.krs.some((k) => k.linked === false)) out.push("noWork");
  return out;
}

/** The units above one, nearest first. */
export function ancestors(units: U[], unitId: string): string[] {
  const by = new Map(units.map((u) => [u.id, u]));
  const out: string[] = [];
  for (let p = by.get(unitId)?.parentId ?? null; p && !out.includes(p); p = by.get(p)?.parentId ?? null) out.push(p);
  return out;
}

/** Reviewers approve: admins, and the lead of any unit above the objective's unit (company objectives: admins only). */
export const canReview = (a: Actor, o: { unitId: string }, units: U[]) => a.isAdmin || ancestors(units, o.unitId).some((id) => a.leadOf.includes(id));

/** The state after an approval in a period: approved waits for Publish in the next period; in the current one it is published at once. */
export const approvedState = (periodState: string | null | undefined): ApprovalState => (periodState === "next" ? "approved" : "published");
/** A new objective's state: a draft in the next period, published otherwise. */
export const newState = (periodState: string | null | undefined): ApprovalState => (periodState === "next" ? "draft" : "published");

/**
 * Publishing a period's approved objectives (AC1). When nothing else is left unpublished it is the cycle's publish:
 * the period becomes the active one (a running current period moves to Closing) and every OKR owner is told.
 * With drafts or reviews left, only the approved objectives are published and the cycle stays as it is.
 */
export function publishPlan(o: { periodId: string; approvedIds: string[]; unpublishedLeft: number; periods: { id: string; state: string }[] }) {
  const target = o.periods.find((p) => p.id === o.periodId);
  const whole = o.approvedIds.length > 0 && o.unpublishedLeft === 0;
  const running = o.periods.find((p) => p.state === "current" && p.id !== o.periodId);
  const activate = target?.state === "next" && (whole || !running);
  return { whole, activate: activate ? o.periodId : null, toClosing: activate && running ? running.id : null };
}

/** A team's planning set is only as far as its least advanced objective (P11): one draft keeps the set in Draft. */
export function setState(states: ApprovalState[]): ApprovalState {
  const order: ApprovalState[] = ["draft", "in_review", "approved", "published"];
  return states.length ? order[Math.min(...states.map((s) => order.indexOf(s)))]! : "draft";
}
