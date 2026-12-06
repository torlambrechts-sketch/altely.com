import type { Status } from "./enums";

type Kr = { id: string; name: string; ownerId: string | null; status: Status; progress: number; due: boolean };
type Ini = { id: string; name: string; ownerId: string | null; status: string };
type Kpi = { id: string; name: string; ownerId: string | null; status: Status; value: number; target: number; unitLabel: string };

/**
 * The weekly digest for one person: priorities (their off-track or at-risk key results and delayed initiatives),
 * key results due a check-in, and scorecard misses. Leaders (scope "all") see the whole organisation.
 */
export function weeklyDigest(me: string, scope: "mine" | "all", d: { krs: Kr[]; initiatives: Ini[]; kpis: Kpi[] }, limit = 5) {
  const mine = <T extends { ownerId: string | null }>(xs: T[]) => (scope === "all" ? xs : xs.filter((x) => x.ownerId === me));
  const rank: Partial<Record<Status, number>> = { off_track: 0, at_risk: 1 };
  const priorities = [
    ...mine(d.krs).filter((k) => k.status === "off_track" || k.status === "at_risk").sort((a, b) => (rank[a.status] ?? 2) - (rank[b.status] ?? 2) || a.progress - b.progress)
      .map((k) => ({ id: k.id, kind: "key_result" as const, name: k.name, status: k.status })),
    ...mine(d.initiatives).filter((i) => i.status === "delayed").map((i) => ({ id: i.id, kind: "initiative" as const, name: i.name, status: "off_track" as Status })),
  ].slice(0, limit);
  const checkIns = mine(d.krs).filter((k) => k.due && k.status !== "completed").slice(0, limit).map((k) => ({ id: k.id, name: k.name }));
  const misses = mine(d.kpis).filter((k) => k.status === "off_track").slice(0, limit).map((k) => ({ id: k.id, name: k.name, value: k.value, target: k.target, unitLabel: k.unitLabel }));
  return { priorities, checkIns, misses };
}
