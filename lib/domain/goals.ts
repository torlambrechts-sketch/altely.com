// Individual goals (prototype gSt, gP, gQual / GA, pMgr).
import type { Status } from "./enums";

const days = (from: string, to: string) => (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;

/** Status from progress and deadline (prototype gSt): done → Completed; ≥ 70 %, or ≥ 30 % with over 45 days left → On track; ≥ 40 % or over 45 days left → At risk; else Off track. */
export function goalHealth(progress: number, due: string | null, today: string): Status {
  if (progress >= 100) return "completed";
  const left = due ? days(today, due) : Infinity;
  if (progress >= 70 || (left > 45 && progress >= 30)) return "on_track";
  return progress >= 40 || left > 45 ? "at_risk" : "off_track";
}

export const SMART_CHECKS = ["spec", "meas", "ach", "rel", "time"] as const;
export type SmartCheck = (typeof SMART_CHECKS)[number];
/**
 * SMART checks (prototype gQual with GA): Specific = a name of 4+ words; Measurable = a measure with a different start and target;
 * Achievable = ticked by hand; Relevant = linked to a key result, or not a performance goal; Time-bound = a deadline.
 */
export function smartChecks(g: { name: string; kind: string; keyResultId: string | null; due: string | null; metric: { label: string; base: number; target: number }; checked?: string[] }) {
  const auto: Record<SmartCheck, boolean> = {
    spec: g.name.trim().split(/\s+/).length >= 4,
    meas: !!g.metric.label && Number(g.metric.base) !== Number(g.metric.target),
    ach: !!g.checked?.includes("ach"),
    rel: !!g.keyResultId || g.kind !== "performance",
    time: !!g.due,
  };
  return { checks: SMART_CHECKS.map((k) => ({ key: k, ok: auto[k] })), passed: SMART_CHECKS.filter((k) => auto[k]).length, total: SMART_CHECKS.length };
}

/** A person's manager (prototype pMgr): the lead of their home unit, or of the nearest unit above it they do not lead. */
export function managerOf(personId: string, homeUnitId: string | null, units: { id: string; parentId: string | null; leadId: string | null }[]): string | null {
  let u = units.find((x) => x.id === homeUnitId);
  while (u) {
    if (u.leadId && u.leadId !== personId) return u.leadId;
    u = units.find((x) => x.id === u!.parentId);
  }
  return null;
}
