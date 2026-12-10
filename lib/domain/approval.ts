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
  // AC3: each key result needs a linked initiative, unless the objective itself is linked to a priority (a pillar or a supported key result).
  if (!o.pillarId && !o.supportsKrId && o.krs.some((k) => k.linked === false)) out.push("noWork");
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
