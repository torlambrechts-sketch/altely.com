/** Cycle overview, planning and close readiness, carry-over chains (OKR spec v18, wave 2: AC53–AC56). Pure functions. */

export type SnapKr = { id: string; title: string; target: number };
export type SnapObj = { objectiveId: string; title: string; krs: SnapKr[] };
export type ScopeKind = "added" | "dropped" | "retargeted";
export type ScopeLine = { kind: ScopeKind; krId: string; title: string; objective: string; before: number | null; after: number | null };

/**
 * AC53: scope change since the period started: key results added, dropped and re-targeted, measured against the start snapshot.
 * A key result whose whole objective was added or dropped counts too.
 */
export function scopeChange(start: SnapObj[], now: SnapObj[]): ScopeLine[] {
  const flat = (xs: SnapObj[]) => new Map(xs.flatMap((o) => o.krs.map((k) => [k.id, { ...k, objective: o.title }] as const)));
  const a = flat(start), b = flat(now);
  const out: ScopeLine[] = [];
  for (const [id, k] of b) {
    const was = a.get(id);
    if (!was) out.push({ kind: "added", krId: id, title: k.title, objective: k.objective, before: null, after: k.target });
    else if (was.target !== k.target) out.push({ kind: "retargeted", krId: id, title: k.title, objective: k.objective, before: was.target, after: k.target });
  }
  for (const [id, k] of a) if (!b.has(id)) out.push({ kind: "dropped", krId: id, title: k.title, objective: k.objective, before: k.target, after: null });
  return out;
}

export const scopeCounts = (lines: ScopeLine[]) => ({
  added: lines.filter((l) => l.kind === "added").length,
  dropped: lines.filter((l) => l.kind === "dropped").length,
  retargeted: lines.filter((l) => l.kind === "retargeted").length,
});

/** AC53: share of key results on pace (on track), 0–100; null with no key results. */
/** AC53: the tone of the "on pace" share: 70 % or more is fine, 40 % or more at risk, below that off track. */
export const onPaceTone = (pct: number | null | undefined): "ok" | "risk" | "off" | undefined => (pct == null ? undefined : pct >= 70 ? "ok" : pct >= 40 ? "risk" : "off");

export function onPaceShare(statuses: (string | null)[]): number | null {
  if (!statuses.length) return null;
  return Math.round((statuses.filter((s) => s === "on_track").length / statuses.length) * 100);
}

export type ApprovalCounts = { draft: number; inReview: number; approved: number };
/** AC54: every team in scope with its draft, in review and approved counts; teams without drafts show zeros. */
export function planningCounts(units: { id: string; name: string }[], objs: { unitId: string | null; approval: string | null }[]): ({ id: string; name: string } & ApprovalCounts)[] {
  return units.map((u) => {
    const mine = objs.filter((o) => o.unitId === u.id);
    return { id: u.id, name: u.name, draft: mine.filter((o) => o.approval === "draft").length, inReview: mine.filter((o) => o.approval === "in_review").length, approved: mine.filter((o) => o.approval === "approved" || o.approval === "published").length };
  });
}

export type Readiness = { id: string; name: string; objectives: number; graded: number; decided: number; retro: boolean; ready: boolean };
/**
 * AC55: close readiness per team: objectives graded (every key result has a final score), decisions made, retrospective written.
 * Teams with no objectives in the period are left out. Ready = all three done.
 */
export function closeReadiness(units: { id: string; name: string }[], objs: { unitId: string | null; graded: boolean; decision: string | null }[], retroDone: Set<string>): Readiness[] {
  return units.flatMap((u) => {
    const mine = objs.filter((o) => o.unitId === u.id);
    if (!mine.length) return [];
    const graded = mine.filter((o) => o.graded).length, decided = mine.filter((o) => !!o.decision).length, retro = retroDone.has(u.id);
    return [{ id: u.id, name: u.name, objectives: mine.length, graded, decided, retro, ready: graded === mine.length && decided === mine.length && retro }];
  });
}

/** AC55: who sees close readiness: admins and leads of a top-level unit (the root or its direct children). */
export function canSeeCloseReadiness(a: { isAdmin: boolean; leadOf: string[] }, units: { id: string; parentId: string | null }[]): boolean {
  if (a.isAdmin) return true;
  const root = units.filter((u) => !u.parentId).map((u) => u.id);
  const top = new Set([...root, ...units.filter((u) => u.parentId && root.includes(u.parentId)).map((u) => u.id)]);
  return a.leadOf.some((id) => top.has(id));
}

/**
 * AC56: the carry-over chain of an objective, oldest first: the period labels it was carried through, ending with its own.
 * Guards against loops. A chain of three or more labels means it was carried over two or more times.
 */
export function carryChain(id: string, objs: Map<string, { carriedFromId: string | null; periodLabel: string }>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  let cur: string | null = id;
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    const o = objs.get(cur);
    if (!o) break;
    out.unshift(o.periodLabel);
    cur = o.carriedFromId;
  }
  return out;
}
export const carriedTimes = (chain: string[]) => Math.max(0, chain.length - 1);

/** AC53: the stage of the cycle from the period states. */
export function cycleStage(states: string[]): "planning" | "active" | "closing" | "closed" {
  if (states.includes("closing")) return "closing";
  if (states.includes("current")) return "active";
  if (states.includes("next")) return "planning";
  return "closed";
}
