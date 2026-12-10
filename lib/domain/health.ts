// Health metrics (F16): status from thresholds, the 4-week trend, and the "red for 2 weeks" hint.
import type { Actor } from "./permissions";
import { ancestors } from "./approval";

export const MAX_METRICS = 8;
export type HealthTone = "green" | "amber" | "red";
type M = { better: "above" | "below"; green: number; red: number };

/** Green at or past the green threshold, red at or past the red one, amber in between. */
export function healthStatus(m: M, value: number): HealthTone {
  if (m.better === "above") return value >= m.green ? "green" : value <= m.red ? "red" : "amber";
  return value <= m.green ? "green" : value >= m.red ? "red" : "amber";
}

/** Thresholds must leave room for amber: green above red when higher is better, below it when lower is better. */
export const thresholdError = (m: M) => ((m.better === "above" ? m.green > m.red : m.green < m.red) ? null : "health.err.thresholds");

/** Trend over the last values (oldest first): better, worse or flat, in the metric's own direction. */
export function healthTrend(m: Pick<M, "better">, values: number[]): "better" | "worse" | "flat" {
  if (values.length < 2) return "flat";
  const d = values[values.length - 1]! - values[0]!;
  if (Math.abs(d) < 1e-9) return "flat";
  return (d > 0) === (m.better === "above") ? "better" : "worse";
}

/** Red in each of the last two weeks: suggest a key result for it next period. */
export const redForTwoWeeks = (tones: HealthTone[]) => tones.length >= 2 && tones.slice(-2).every((x) => x === "red");

/** Add, edit or remove a unit's metrics: admins and leads of the unit or above. Check in: also the metric's owner. */
export const canManageHealth = (a: Actor, unitId: string, units: { id: string; parentId: string | null }[]) => a.isAdmin || [unitId, ...ancestors(units, unitId)].some((id) => a.leadOf.includes(id));
export const canCheckInHealth = (a: Actor, m: { ownerId: string | null; unitId: string }, units: { id: string; parentId: string | null }[]) => m.ownerId === a.personId || canManageHealth(a, m.unitId, units);
