// Lab › Executive brief: money against plan per initiative and portfolio (pillar), and the four answers. Pure functions.

export type SpendRow = { initiativeId: string; month: string; plan: number; actual: number | null };
export type SpendHealth = "on_plan" | "watch" | "at_risk";
export const SPEND_HEALTH: SpendHealth[] = ["on_plan", "watch", "at_risk"];
/** Within this many % of plan is "on plan"; more than UNDER % under or OVER % over plan is "at risk". */
export const ON_PLAN = 10, UNDER = 50, OVER = 20;

/** The last month with reported actuals (YYYY-MM), or null. */
export const reportedThrough = (rows: SpendRow[]) => rows.filter((r) => r.actual != null).map((r) => r.month).sort().at(-1) ?? null;

export type Money = { planToDate: number; actual: number; planYear: number; variance: number; shortfall: number; health: SpendHealth };

/** Plan vs actual through the reported month; variance in % (actual against plan to date). */
export function money(rows: SpendRow[], through: string | null): Money {
  const done = rows.filter((r) => through && r.month <= through);
  const planToDate = done.reduce((a, r) => a + r.plan, 0);
  const actual = done.reduce((a, r) => a + (r.actual ?? 0), 0);
  const planYear = rows.reduce((a, r) => a + r.plan, 0);
  const variance = planToDate ? Math.round((actual / planToDate - 1) * 100) : 0;
  return { planToDate, actual, planYear, variance, shortfall: Math.max(0, planToDate - actual), health: spendHealth(variance) };
}

export function spendHealth(variance: number): SpendHealth {
  if (Math.abs(variance) <= ON_PLAN) return "on_plan";
  return variance < -UNDER || variance > OVER ? "at_risk" : "watch";
}

/** Plan and actual summed per month (actual null for months not reported). */
export function byMonth(rows: SpendRow[], months: string[]) {
  return months.map((m) => {
    const xs = rows.filter((r) => r.month === m);
    const reported = xs.some((r) => r.actual != null);
    return { month: m, plan: xs.reduce((a, r) => a + r.plan, 0), actual: reported ? xs.reduce((a, r) => a + (r.actual ?? 0), 0) : null };
  });
}

/** The twelve months of the year that holds `month` (YYYY-MM). */
export const yearMonths = (month: string) => Array.from({ length: 12 }, (_, i) => `${month.slice(0, 4)}-${String(i + 1).padStart(2, "0")}`);

/** How much of the expected movement on a key result an initiative carries: its share of the year's plan among the initiatives moving it. */
export function shareWord(share: number): "all" | "most" | "half" | "third" | "some" {
  if (share >= 0.99) return "all";
  if (share > 0.6) return "most";
  if (share >= 0.4) return "half";
  if (share >= 0.25) return "third";
  return "some";
}

export type BriefIni = { id: string; name: string; pillarId: string | null; status: string; progress: number; due: string | null; money: Money };
export type BriefPillar = { id: string; name: string };

/** The four answers: on track, money at risk, what needs me (decisions), what needs a look. */
export function briefAnswers(inis: BriefIni[], pillars: BriefPillar[], decisions: number) {
  const onPlan = inis.filter((i) => i.money.health === "on_plan");
  const under = inis.filter((i) => i.money.variance < -ON_PLAN).sort((a, b) => b.money.shortfall - a.money.shortfall);
  const over = inis.filter((i) => i.money.variance > ON_PLAN).sort((a, b) => b.money.variance - a.money.variance);
  const shortBy = (p: BriefPillar) => inis.filter((i) => i.pillarId === p.id && i.money.health !== "on_plan").reduce((a, i) => a + Math.abs(i.money.actual - i.money.planToDate), 0);
  const riskPillar = [...pillars].sort((a, b) => shortBy(b) - shortBy(a))[0] ?? null;
  const look = [...inis].sort((a, b) => Math.abs(b.money.variance) - Math.abs(a.money.variance))[0] ?? null;
  return {
    onPlan: onPlan.length, total: inis.length, riskPillar,
    atRisk: under.reduce((a, i) => a + i.money.shortfall, 0), under, over,
    decisions, look,
    health: SPEND_HEALTH.map((h) => ({ health: h, n: inis.filter((i) => i.money.health === h).length })),
  };
}

/** Ready-made questions for the portfolio agent, answered from the data (no AI yet). */
export const AGENT_QUESTIONS = ["miss", "release", "got"] as const;
export type AgentQuestion = (typeof AGENT_QUESTIONS)[number];

/** Initiatives that will miss the quarter: due by its end, not completed, and delayed, under review or under 70 % done. */
export function willMiss(inis: BriefIni[], today: string) {
  const m = Number(today.slice(5, 7));
  const qEnd = `${today.slice(0, 4)}-${String(Math.ceil(m / 3) * 3).padStart(2, "0")}-31`;
  return inis.filter((i) => i.status !== "completed" && i.due && i.due <= qEnd && (i.status === "delayed" || i.status === "under_review" || i.progress < 70));
}

/** Money € k → "€1.84m" or "€420k". */
export const eur = (k: number) => (Math.abs(k) >= 1000 ? `€${(k / 1000).toFixed(2)}m` : `€${Math.round(k)}k`);
