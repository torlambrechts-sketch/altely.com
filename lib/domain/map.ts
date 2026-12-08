// Wave 5 rules: strategy builder checks, blocked items, timeline scale, framework level names. Pure functions.

export type BuilderInput = {
  vision: string; purpose: string; ambitionCount: number;
  pillars: { id: string }[];
  objectives: { id: string; pillarId: string | null; unitId: string | null; ownerId: string | null; runTheBusiness: boolean }[];
  keyResults: { objectiveId: string; ownerId: string | null; baseline: number; target: number }[];
  initiatives: { objectiveId: string }[];
};
export type BuilderCheck = { key: string; ok: boolean; failing: number; total: number; fix: string };

/** Checks the company strategy and says what to strengthen (Strategy builder). */
export function builderChecks(d: BuilderInput): BuilderCheck[] {
  const company = d.objectives.filter((o) => !o.unitId && !o.runTheBusiness);
  const c = (key: string, failing: number, total: number, fix: string): BuilderCheck => ({ key, ok: failing === 0, failing, total, fix });
  return [
    c("vision", d.vision.trim() && d.purpose.trim() ? 0 : 1, 1, "strategy/foundation"),
    c("ambition", d.ambitionCount > 0 ? 0 : 1, 1, "strategy/foundation?tab=horizons"),
    c("pillarCount", d.pillars.length >= 3 && d.pillars.length <= 5 ? 0 : 1, 1, "strategy/foundation?tab=pillars"),
    c("pillarObjectives", d.pillars.filter((p) => !company.some((o) => o.pillarId === p.id)).length, d.pillars.length, "strategy/plan"),
    c("objectiveKrs", company.filter((o) => !d.keyResults.some((k) => k.objectiveId === o.id)).length, company.length, "strategy/plan"),
    c("objectiveOwners", company.filter((o) => !o.ownerId).length, company.length, "strategy/plan?view=list"),
    c("krTargets", d.keyResults.filter((k) => k.target === k.baseline).length, d.keyResults.length, "strategy/plan"),
    c("objectiveInitiatives", company.filter((o) => !d.initiatives.some((i) => i.objectiveId === o.id)).length, company.length, "strategy/plan"),
  ];
}
export const builderScore = (checks: BuilderCheck[]) => Math.round((checks.filter((c) => c.ok).length / Math.max(1, checks.length)) * 100);

export type Dep = { id: string; fromType: string; fromId: string; toType: string; toId: string; kind: "blocks" | "depends_on"; status: "active" | "broken" | "resolved" };

/** What is blocking an item: things that block it, and things it depends on that are broken. */
export function blockersOf(deps: Dep[], type: string, id: string) {
  return deps.filter((d) => d.status !== "resolved" && (
    (d.kind === "blocks" && d.toType === type && d.toId === id) ||
    (d.kind === "depends_on" && d.status === "broken" && d.fromType === type && d.fromId === id)
  )).map((d) => (d.kind === "blocks" ? { dep: d, type: d.fromType, id: d.fromId } : { dep: d, type: d.toType, id: d.toId }));
}

/** An objective is blocked when one of its initiatives is blocked. */
export function blockedObjectives(deps: Dep[], initiatives: { id: string; objectiveId: string }[]) {
  const out = new Map<string, { initiativeId: string; blocker: ReturnType<typeof blockersOf>[number] }[]>();
  for (const i of initiatives) for (const b of blockersOf(deps, "initiative", i.id)) out.set(i.objectiveId, [...(out.get(i.objectiveId) ?? []), { initiativeId: i.id, blocker: b }]);
  return out;
}

/** Months covering the given date ranges (first of each month), padded by one month at the end. */
export function monthsBetween(ranges: { start: string | null; due: string | null }[], now = new Date()): Date[] {
  const ds = ranges.flatMap((r) => [r.start, r.due]).filter(Boolean).map((x) => new Date(x!));
  const lo = new Date(Math.min(now.getTime(), ...ds.map((d) => d.getTime())));
  const hi = new Date(Math.max(now.getTime(), ...ds.map((d) => d.getTime())));
  const out: Date[] = [];
  for (let d = new Date(lo.getFullYear(), lo.getMonth(), 1); d <= new Date(hi.getFullYear(), hi.getMonth() + 1, 1); d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) out.push(d);
  return out;
}
/** Position of a date as a percentage of the month scale. */
export function datePct(date: string | Date, months: Date[]): number {
  const t = new Date(date).getTime();
  const a = months[0]!.getTime(), last = months[months.length - 1]!;
  const b = new Date(last.getFullYear(), last.getMonth() + 1, 1).getTime();
  return Math.max(0, Math.min(100, ((t - a) / (b - a)) * 100));
}

/** Days covered by a share (percent) of the month scale. */
export function pctDays(pct: number, months: Date[]): number {
  const a = months[0]!.getTime(), last = months[months.length - 1]!;
  const b = new Date(last.getFullYear(), last.getMonth() + 1, 1).getTime();
  return Math.round(((pct / 100) * (b - a)) / 86400000);
}
/** An ISO date (YYYY-MM-DD) moved by a number of days. */
export function shiftDate(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** UI text overrides for a framework pack's level names (written as org-level ui_strings). */
export function frameworkTerms(levels: Record<string, [string, string]>): Record<string, string> {
  const L = (k: string, i: 0 | 1) => levels[k]?.[i] ?? "";
  return {
    "plan.type.ambition": L("ambition", 0), "plan.type.pillar": L("pillar", 0), "plan.type.objective": L("obj", 0),
    "plan.type.key_result": L("kr", 0), "plan.type.initiative": L("ini", 0),
    "plan.f.pillar": L("pillar", 0), "plan.col.objective": L("obj", 0), "plan.col.krs": L("kr", 1),
    "fnd.tab.pillars": L("pillar", 1), "plan.ov.byPillar": `${L("pillar", 0)} progress`, "health.kpi": L("kpi", 0),
    "entity.pillar": L("pillar", 0), "entity.objective": L("obj", 0), "entity.key_result": L("kr", 0), "entity.initiative": L("ini", 0),
    "plan.add.pillar": `Add ${L("pillar", 0).toLowerCase()}`, "plan.add.objective": `Add ${L("obj", 0).toLowerCase()}`, "plan.add.key_result": `Add ${L("kr", 0).toLowerCase()}`, "plan.add.initiative": `Add ${L("ini", 0).toLowerCase()}`,
    "plan.newObjective": `+ New ${L("obj", 0).toLowerCase()}`,
  };
}
