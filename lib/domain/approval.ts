// Planning and approval (F9): who reviews an objective, what blocks sending it to review, and the next state.
import type { Actor } from "./permissions";
import type { ApprovalState } from "./enums";

export type Blocker = "noSupports" | "noKrs" | "sameTarget" | "noWork";
type U = { id: string; parentId: string | null };

/** Why an objective cannot be sent to review (AC2, AC3): a team objective needs a supports link, and key results with a target that differs from the start. */
export function sendBlockers(o: { top: boolean; supportsKrId: string | null; pillarId?: string | null; krs: { startValue: number; target: number; linked?: boolean }[]; /** P13 setting, on by default. */ supportsRequired?: boolean }): Blocker[] {
  const out: Blocker[] = [];
  if (!o.top && !o.supportsKrId && o.supportsRequired !== false) out.push("noSupports");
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

export type ReviewerSetting = "lead" | "ceo" | "both";
export type ReviewRule = "any" | "all";
export const REVIEWER_SETTINGS: readonly ReviewerSetting[] = ["lead", "ceo", "both"];
export const REVIEW_RULES: readonly ReviewRule[] = ["any", "all"];

/**
 * The units whose leads review an objective (F9 setting): the department lead (the unit just above), the CEO (the top unit), or both.
 * Company objectives (the top unit) have none: admins approve them (the CEO or strategy lead role).
 */
export function reviewerUnits(units: U[], unitId: string, setting: ReviewerSetting = "both"): string[] {
  const up = ancestors(units, unitId);
  if (!up.length) return [];
  const lead = up[0]!, ceo = up[up.length - 1]!;
  return [...new Set(setting === "lead" ? [lead] : setting === "ceo" ? [ceo] : [lead, ceo])];
}

/** Reviewers approve: admins, and the lead of a reviewing unit (the setting); company objectives: admins only. */
export const canReview = (a: Actor, o: { unitId: string }, units: U[], setting: ReviewerSetting = "both") => a.isAdmin || reviewerUnits(units, o.unitId, setting).some((id) => a.leadOf.includes(id));

/**
 * One reviewer approves (F9). With "any one approves", or when an admin approves, the objective is approved; with "all must approve"
 * it waits until every assigned reviewer has approved. Returns who has approved so far and whether that completes the approval.
 */
export function approveStep(o: { rule: ReviewRule; reviewers: string[]; approvedBy: string[]; me: string; isAdmin: boolean }) {
  const approvedBy = [...new Set([...o.approvedBy, o.me])];
  const done = o.isAdmin || o.rule === "any" || o.reviewers.every((r) => approvedBy.includes(r));
  return { approvedBy, done };
}

/** When a review is due: a working week after it was sent (YYYY-MM-DD). */
export function reviewDueOn(sentOn: string, days = 7): string {
  const d = new Date(`${sentOn}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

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
