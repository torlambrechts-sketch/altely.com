// Team retrospective and confidence accuracy at close (F10, UF8).
import type { Actor } from "./permissions";
import { ancestors } from "./approval";
import { addWeeks } from "./okr";

/** The middle week of a period (week 7 of 13): the confidence read there is compared with the final score. */
export const midWeek = (start: string, weeks: number) => addWeeks(start, Math.ceil(weeks / 2) - 1);

/** How well confidence (0–10) at mid-cycle predicted the final score (0.0–1.0): 100 minus the mean gap in points; null without pairs. */
export function confidenceAccuracy(pairs: { confidence: number | null; score: number }[]): number | null {
  const ok = pairs.filter((p): p is { confidence: number; score: number } => p.confidence !== null);
  if (!ok.length) return null;
  const gap = ok.reduce((a, p) => a + Math.abs(p.confidence / 10 - p.score), 0) / ok.length;
  return Math.round((1 - gap) * 100);
}

/** Who writes a team's retrospective: admins and leads of the unit or a unit above. */
export const canWriteRetro = (a: Actor, unitId: string, units: { id: string; parentId: string | null }[]) => a.isAdmin || [unitId, ...ancestors(units, unitId)].some((id) => a.leadOf.includes(id));

/** A retrospective counts as written once every question has an answer. */
export const retroDone = (r: { worked: string; notWorked: string; change: string } | null | undefined) => !!r && [r.worked, r.notWorked, r.change].every((s) => s.trim().length > 0);
