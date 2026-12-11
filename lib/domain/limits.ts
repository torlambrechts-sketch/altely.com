// Limits and approvals (P13): soft limits warn (quality hints), the hard cap blocks a new objective, and the approval mode decides which target changes need a request.

import type { ReviewerSetting, ReviewRule } from "./approval";

export type TargetApproval = "committed" | "all" | "none";
export type Limits = { objectives: number; krsMax: number; hardCap: number | null; targetApproval: TargetApproval; /** The locked tag list; empty means free tags (F2). */ tags: string[]; /** Hours a person gives to OKR work per week, for the planning capacity check (P14, F4). */ okrHours: number; /** F9: who reviews team OKRs, and whether all of them or any one must approve. */ reviewer: ReviewerSetting; reviewRule: ReviewRule };
export const TARGET_APPROVALS: readonly TargetApproval[] = ["committed", "all", "none"];

/** The org's limits with the product defaults: 3 objectives per unit and period, 5 key results per objective, no hard cap, committed objectives need approval. */
export function limitsOf(settings: { limits?: Partial<Limits> | null } | null | undefined): Limits {
  const l = settings?.limits ?? {};
  return { objectives: l.objectives ?? 3, krsMax: l.krsMax ?? 5, hardCap: l.hardCap ?? null, targetApproval: l.targetApproval ?? "committed", tags: l.tags ?? [], okrHours: l.okrHours ?? 8, reviewer: l.reviewer ?? "both", reviewRule: l.reviewRule ?? "any" };
}

/** A new objective is refused when the unit already has the hard cap's number of objectives in the period. */
export const overHardCap = (count: number, l: Pick<Limits, "hardCap">) => l.hardCap != null && count >= l.hardCap;

/** Settings check: the soft limit at most the hard cap; key results 2–10; objectives 1–10. Returns a strings key or null. */
export function limitsError(l: Limits): string | null {
  if (l.objectives < 1 || l.objectives > 10 || l.krsMax < 2 || l.krsMax > 10 || l.okrHours < 1 || l.okrHours > 40) return "limits.err.range";
  if (l.hardCap != null && (l.hardCap < l.objectives || l.hardCap > 20)) return "limits.err.cap";
  return null;
}

/** Tags an objective may not use because the admin locked the tag list (F2: "free tags, admin can lock the tag list"). Case-insensitive. */
export function tagsNotAllowed(tags: string[], l: Pick<Limits, "tags">): string[] {
  if (!l.tags.length) return [];
  const ok = new Set(l.tags.map((x) => x.toLowerCase()));
  return tags.filter((x) => !ok.has(x.toLowerCase()));
}
