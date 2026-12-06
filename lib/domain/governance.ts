import type { Status } from "./enums";

type Scored = { likelihood: number; impact: number; prevLikelihood?: number | null; prevImpact?: number | null };

/** Risk score = likelihood × impact (1–25). */
export const riskScore = (r: Scored) => r.likelihood * r.impact;
/** High ≥ 15, medium ≥ 9, otherwise low (prototype rCol). */
export const riskBand = (score: number): "high" | "medium" | "low" => (score >= 15 ? "high" : score >= 9 ? "medium" : "low");
/** Status tone used for the score badge and heat-map cell. */
export const riskTone = (score: number): Status => ({ high: "off_track", medium: "at_risk", low: "on_track" } as const)[riskBand(score)];
/** Compared with the previous score. */
export function riskTrend(r: Scored): "rising" | "falling" | "stable" {
  const prev = (r.prevLikelihood ?? r.likelihood) * (r.prevImpact ?? r.impact);
  const d = riskScore(r) - prev;
  return d > 0 ? "rising" : d < 0 ? "falling" : "stable";
}
/** Highest score first. */
export const sortRisks = <R extends Scored>(rs: R[]) => [...rs].sort((a, b) => riskScore(b) - riskScore(a));

/** Directors who should read a pack (everyone on the board but the author) and when they read it. */
export const packReads = (directors: string[], preparedBy: string | null, reads: Record<string, string>) =>
  directors.filter((d) => d !== preparedBy).map((id) => ({ id, readAt: reads[id] ?? null }));

/** The pre-read is due 48 hours before the board meeting. */
export function preReadDue(meetingDate: string) {
  const d = new Date(`${meetingDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 2);
  return d.toISOString().slice(0, 10);
}
