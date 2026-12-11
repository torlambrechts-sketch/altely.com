// Close and grade: scores at the end of a period (spec v7, "Scoring at close"), decisions and who may grade.
import type { Actor } from "./permissions";
import { canEditObjective } from "./okrEdit";

/** Default score = final progress as 0.0–1.0, one decimal. */
export const calcScore = (progress: number) => Math.round(Math.max(0, Math.min(100, progress)) / 10) / 10;

/** The score that counts: the adjusted one if set, else the calculated one. */
export const effectiveScore = (kr: { score: number | null; progress: number }) => kr.score ?? calcScore(kr.progress);

/** Bands: 0.0–0.3 red, 0.4–0.6 amber, 0.7–1.0 green. */
export const scoreTone = (s: number): "off" | "risk" | "on" => (s < 0.35 ? "off" : s < 0.65 ? "risk" : "on");

/** Objective score: the mean of its key results' scores, one decimal; null without key results. */
export const objectiveScore = (scores: number[]) => (scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null);

/** An adjusted score (different from the calculated one) needs a reason. */
export const needsReason = (score: number, progress: number) => Math.abs(score - calcScore(progress)) > 0.001;

/** Grading an objective (scores, decision, learning) is for whoever may edit it, in the current period. */
/** Grading is open while the period is current or closing; AC13 (v18): after an admin started the next period with objectives ungraded, those objectives can still be graded in the closed period. */
export const canGrade = (a: Actor, o: { unitId: string; ownerId: string | null; decision?: string | null }, periodState: string | null) =>
  (["current", "closing"].includes(periodState ?? "current") || (periodState === "closed" && "decision" in o && o.decision === null)) && canEditObjective(a, o);

/** F17: per template, how many objectives were started from it and the average final score of those graded (KR scores, 0–1). */
export function templateUsage(objs: { id: string; templateId: string | null; decision: string | null }[], krs: { objectiveId: string; score: number | null }[]): Record<string, { n: number; score: number | null }> {
  const out: Record<string, { n: number; score: number | null }> = {};
  for (const o of objs) {
    if (!o.templateId) continue;
    const u = (out[o.templateId] ??= { n: 0, score: null });
    u.n++;
  }
  for (const id of Object.keys(out)) {
    const graded = objs.filter((o) => o.templateId === id && o.decision).map((o) => objectiveScore(krs.filter((k) => k.objectiveId === o.id && k.score != null).map((k) => k.score!))).filter((x): x is number => x != null);
    out[id]!.score = objectiveScore(graded);
  }
  return out;
}
