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

/**
 * The stretch a key result has to reach its target (design E(d)): from the period start to its due date when that falls
 * inside the period, else the whole period.
 */
export function krPeriod(p: Period, dueOn?: string | null): Period {
  if (!dueOn) return p;
  return { start: p.start, weeks: Math.min(p.weeks, Math.max(1, weeksBetween(p.start, dueOn) + 1)) };
}

/** Expected progress (0–100) of a key result at the end of `week`: a straight line to its due date (or the period end). */
export function krExpectedPct(p: Period, week: string, dueOn?: string | null): number {
  const n = periodWeek(p, week), w = krPeriod(p, dueOn).weeks;
  return Math.round(Math.max(0, Math.min(1, n / Math.max(1, w))) * 100);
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
    return { week, n: i + 1, actual: inWeek ? inWeek.value : null, ideal: idealAt(kr, krPeriod(p, kr.dueOn), i + 1) };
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

/** The pillar an objective serves: its own, else the pillar of the objective owning the key result it supports (up the chain). */
export function pillarOf(objs: { id: string; pillarId: string | null; supportsKrId: string | null }[], krObjective: Map<string, string>, objId: string): string | null {
  const by = new Map(objs.map((o) => [o.id, o]));
  const seen = new Set<string>();
  for (let o = by.get(objId); o && !seen.has(o.id); o = o.supportsKrId ? by.get(krObjective.get(o.supportsKrId) ?? "") : undefined) {
    if (o.pillarId) return o.pillarId;
    seen.add(o.id);
  }
  return null;
}

/** Alignment matrix (F5): objectives per unit and pillar ("none" = not linked), and how many objectives cover each pillar. */
export function alignment<O extends { id: string; unitId: string; pillarId: string | null; supportsKrId: string | null }>(objs: O[], krObjective: Map<string, string>, pillarIds: string[]) {
  const cells = new Map<string, O[]>();
  for (const o of objs) {
    const p = pillarOf(objs, krObjective, o.id) ?? "none";
    const k = `${o.unitId}|${pillarIds.includes(p) ? p : "none"}`;
    cells.set(k, [...(cells.get(k) ?? []), o]);
  }
  const coverage = Object.fromEntries([...pillarIds, "none"].map((p) => [p, objs.filter((o) => (pillarOf(objs, krObjective, o.id) ?? "none") === p).length]));
  return { cell: (unitId: string, pillarId: string) => cells.get(`${unitId}|${pillarId}`) ?? [], coverage };
}
