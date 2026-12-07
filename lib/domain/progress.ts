// Progress and status rules (handover §6). Pages never compute these themselves.
import type { Status, InitiativeStatus } from "./enums";

export type KrLike = { baseline: number; current: number; target: number; status: Status };

/** clamp((current − baseline) / (target − baseline) × 100, 0, 100). Completed = 100; target = baseline → 0. */
export function krProgress(kr: KrLike): number {
  if (kr.status === "completed") return 100;
  const span = kr.target - kr.baseline;
  if (span === 0) return 0;
  return Math.round(Math.min(100, Math.max(0, ((kr.current - kr.baseline) / span) * 100)));
}

export function average(values: number[]): number {
  return values.length ? Math.round(values.reduce((s, v) => s + v, 0) / values.length) : 0;
}

/** Worst child status: any Off track → Off track; else any At risk → At risk; all Completed → Completed; else On track. */
export function rollupStatus(children: Status[]): Status {
  if (!children.length) return "not_started";
  if (children.includes("off_track")) return "off_track";
  if (children.includes("at_risk")) return "at_risk";
  if (children.every((s) => s === "completed")) return "completed";
  if (children.every((s) => s === "not_started")) return "not_started";
  return "on_track";
}

/** Initiative status shown with the same colours as plan statuses. */
export function initiativeTone(s: InitiativeStatus): Status {
  return ({ not_started: "not_started", in_progress: "on_track", under_review: "at_risk", delayed: "off_track", completed: "completed" } as const)[s];
}

export type PlanData = {
  pillars: { id: string; name: string; sort: number }[];
  objectives: { id: string; pillarId: string | null; unitId: string | null; supportsId: string | null; runTheBusiness: boolean }[];
  keyResults: (KrLike & { id: string; objectiveId: string })[];
  initiatives: { id: string; objectiveId: string; status: InitiativeStatus; progress: number }[];
};

/** Progress and status for every objective, pillar and the plan. */
export function rollup(d: PlanData) {
  const kr = new Map(d.keyResults.map((k) => [k.id, krProgress(k)]));
  const obj = new Map<string, { progress: number; status: Status }>();
  for (const o of d.objectives) {
    const krs = d.keyResults.filter((k) => k.objectiveId === o.id);
    obj.set(o.id, { progress: average(krs.map((k) => kr.get(k.id)!)), status: rollupStatus(krs.map((k) => k.status)) });
  }
  const pillar = new Map<string, { progress: number; status: Status }>();
  for (const p of d.pillars) {
    const os = d.objectives.filter((o) => o.pillarId === p.id && !o.runTheBusiness).map((o) => obj.get(o.id)!);
    pillar.set(p.id, { progress: average(os.map((o) => o.progress)), status: rollupStatus(os.map((o) => o.status)) });
  }
  const ps = [...pillar.values()];
  return { kr, obj, pillar, plan: { progress: average(ps.map((p) => p.progress)), status: rollupStatus(ps.map((p) => p.status)) } };
}

/** KPI status: on target; within the band (% of target) → At risk; else Off track. */
export function kpiStatus(k: { value: number; target: number; direction: "up" | "down"; band: number }): Status {
  const gap = k.direction === "up" ? k.target - k.value : k.value - k.target;
  if (gap <= 0) return "on_track";
  return gap <= Math.abs(k.target) * (k.band / 100) ? "at_risk" : "off_track";
}

/** Calculated initiative status from progress against time; an owner may override it with a reason (handover §6). */
export function calculatedInitiativeStatus(i: { progress: number; start: string | null; due: string | null }, now = new Date()): InitiativeStatus {
  if (i.progress >= 100) return "completed";
  const start = i.start ? new Date(i.start).getTime() : null, due = i.due ? new Date(i.due).getTime() : null;
  if (start && now.getTime() < start && i.progress === 0) return "not_started";
  if (due && now.getTime() > due) return "delayed";
  if (start && due && due > start) {
    const expected = ((now.getTime() - start) / (due - start)) * 100;
    if (i.progress < expected - 20) return "delayed";
  }
  return i.progress > 0 || (start && now.getTime() >= start) ? "in_progress" : "not_started";
}

export type KrIssue = "no_owner" | "no_target" | "stale";
/** Key result quality: missing owner, target equal to baseline, or no check-in for 14 days. */
export function krQuality(k: { ownerId: string | null; baseline: number; target: number; lastCheckIn: number | null }, now = Date.now()): KrIssue[] {
  const out: KrIssue[] = [];
  if (!k.ownerId) out.push("no_owner");
  if (k.target === k.baseline) out.push("no_target");
  if (!k.lastCheckIn || now - k.lastCheckIn > 14 * 86_400_000) out.push("stale");
  return out;
}

/** Tone of a task status (for pills and dots). */
export function taskTone(s: "to_do" | "in_progress" | "in_review" | "blocked" | "done"): Status {
  return ({ to_do: "not_started", in_progress: "on_track", in_review: "at_risk", blocked: "off_track", done: "completed" } as const)[s];
}
