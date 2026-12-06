import type { WorkspaceStage } from "./enums";

export type PfItem = { id: string; rank: number; stage: WorkspaceStage; done: boolean };
export type PfAlloc = { workspaceId: string; personId: string | null; role: string; pct: number; from: string; to: string };
export type FitIssue = { who: string; month: string; value: number; cap: number } | { who: string; month: string; role: true };

/** `n` months (YYYY-MM) from `start`. */
export function months(start: string, n: number) {
  const [y, m] = start.split("-").map(Number) as [number, number];
  return Array.from({ length: n }, (_, i) => { const d = new Date(Date.UTC(y, m - 1 + i, 1)); return d.toISOString().slice(0, 7); });
}
/** Move a YYYY-MM or YYYY-MM-DD date by whole months. */
export function shiftMonth(s: string, by: number) {
  const [y, m, d] = s.split("-").map(Number) as [number, number, number?];
  const x = new Date(Date.UTC(y, m - 1 + by, 1));
  const ym = x.toISOString().slice(0, 7);
  if (d === undefined) return ym;
  const last = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate();
  return `${ym}-${String(Math.min(d, last)).padStart(2, "0")}`;
}
const inRange = (m: string, a: PfAlloc) => m >= a.from && m <= a.to;
/** Closed or finished work does not use capacity; proposed work does unless left out. */
export const counts = (w: PfItem, includeProposed = true) => !w.done && w.stage !== "closed" && (includeProposed || w.stage !== "proposed");

/** % of each person's time per month (key: person id or "@role"). */
export function load(items: PfItem[], allocs: PfAlloc[], ms: string[], includeProposed = true) {
  const live = new Set(items.filter((w) => counts(w, includeProposed)).map((w) => w.id));
  const out: Record<string, Record<string, number>> = {};
  for (const a of allocs) {
    if (!live.has(a.workspaceId)) continue;
    const who = a.personId ?? `@${a.role}`;
    for (const m of ms) if (inRange(m, a)) (out[who] ??= {})[m] = (out[who]![m] ?? 0) + a.pct;
  }
  return out;
}

/** Capacity fit in priority order: the first month a workspace pushes someone over their project capacity, or needs an unfilled role. */
export function fit(items: PfItem[], allocs: PfAlloc[], ms: string[], cap: (personId: string) => number, includeProposed = true) {
  const cum: Record<string, Record<string, number>> = {};
  const out: Record<string, FitIssue[] | null> = {};
  for (const w of [...items].sort((a, b) => a.rank - b.rank)) {
    if (!counts(w, includeProposed)) { out[w.id] = null; continue; }
    const issues: FitIssue[] = [];
    for (const a of allocs.filter((x) => x.workspaceId === w.id)) {
      for (const m of ms) {
        if (!inRange(m, a)) continue;
        if (!a.personId) { if (!issues.some((i) => i.who === `@${a.role}`)) issues.push({ who: `@${a.role}`, month: m, role: true }); continue; }
        const v = ((cum[a.personId] ??= {})[m] = (cum[a.personId]![m] ?? 0) + a.pct);
        if (v > cap(a.personId) && !issues.some((i) => i.who === a.personId)) issues.push({ who: a.personId, month: m, value: v, cap: cap(a.personId) });
      }
    }
    out[w.id] = issues;
  }
  return out;
}
