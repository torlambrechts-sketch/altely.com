// Strategy period and key result trend: which week of the period we are in, and the ideal path from start to target.
import { addWeeks, type Kr, type CheckIn } from "./okr";

export type Period = { start: string; weeks: number };
export type TrendPoint = { week: string; n: number; actual: number | null; ideal: number };

const DAY = 86_400_000;
const weeksBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / (7 * DAY));

/** Week number of `week` in the period (1-based), clamped to 1…weeks. */
export function periodWeek(p: Period, week: string): number {
  return Math.min(p.weeks, Math.max(1, weeksBetween(p.start, week) + 1));
}

/** The value a key result should have reached by the end of week `n` (1-based) of the period: a straight line from start to target. */
export function idealAt(kr: Pick<Kr, "startValue" | "target">, p: Period, n: number): number {
  const f = Math.min(1, Math.max(0, n / p.weeks));
  return kr.startValue + (kr.target - kr.startValue) * f;
}

/** One point per week of the period: the latest check-in value of that week (null if none, or in the future) and the ideal value. */
export function trend(kr: Kr, checkIns: CheckIn[], p: Period, now: string): TrendPoint[] {
  const mine = checkIns.filter((c) => c.keyResultId === kr.id);
  return Array.from({ length: p.weeks }, (_, i) => {
    const week = addWeeks(p.start, i);
    const inWeek = week <= now ? mine.filter((c) => c.week === week).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0] : undefined;
    return { week, n: i + 1, actual: inWeek ? inWeek.value : null, ideal: idealAt(kr, p, i + 1) };
  });
}

/** How many objectives support one of these key results (team objectives under a company objective). */
export const supportCount = (krIds: string[], objs: { supportsKrId: string | null }[]) => objs.filter((o) => o.supportsKrId && krIds.includes(o.supportsKrId)).length;

/** Group objectives by pillar, in pillar order; objectives without a pillar go last under `null`. Empty pillars stay. */
export function byPillar<O extends { pillarId: string | null }>(pillarIds: string[], objs: O[]) {
  const groups: { pillarId: string | null; objs: O[] }[] = pillarIds.map((id) => ({ pillarId: id, objs: objs.filter((o) => o.pillarId === id) }));
  const rest = objs.filter((o) => !o.pillarId || !pillarIds.includes(o.pillarId));
  return rest.length ? [...groups, { pillarId: null, objs: rest }] : groups;
}
