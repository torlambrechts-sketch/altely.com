import "server-only";
import { and, eq, or } from "drizzle-orm";
import { db } from "@/db/client";
import { pillars, savedReports, people, annotations, units } from "@/db/schema";
import type { Ctx } from "./context";
import { load } from "./home";
import { getPeriods } from "./periods";
import { addWeeks, isoWeek, avgProgress, confidenceOf, confidenceTone, formatValue, type Kr } from "@/lib/domain/okr";
import { rollup, checkInRate, rateTone, matchesReport, type ReportFilter } from "@/lib/domain/reports";
import { attention, isStale } from "@/lib/domain/changes";
import { periodWeek } from "@/lib/domain/strategy";
import { expectedPct, latest, krState, confidenceSeries } from "@/lib/domain/okr";
import type { ReportGroup, HeatRow, Tile, WeekPoint, ReviewObjective, AttentionRow } from "@/components/betelos/home/types";

type D = Awaited<ReturnType<typeof load>>;
/** The weeks of the shown period up to the week it is judged at. */
const weeksOf = (d: D) => (d.period ? Array.from({ length: d.period.weeks }, (_, i) => addWeeks(d.period!.start, i)).filter((w) => w <= d.week) : [d.week]);
const group = (d: D, id: string, name: string, sub: string, ks: Kr[], weeks: string[]): ReportGroup => {
  const r = rollup(ks, d.ci, d.week, weeks);
  return { id, name, sub, krs: r.krs, progress: r.progress, on: r.health.on, risk: r.health.risk, off: r.health.off, none: r.health.none, onShare: r.onShare, rate: r.rate, avgRate: r.avgRate };
};

type PillarRow = typeof pillars.$inferSelect;
/** Pillar of an objective: its own, else the pillar of the objective it supports (up the chain). */
const pillarFinder = (d: D) => {
  const of = (objId: string, seen = new Set<string>()): string | null => {
    const o = d.objs.find((x) => x.id === objId);
    if (!o || seen.has(o.id)) return null;
    if (o.pillarId) return o.pillarId;
    const up = o.supportsKrId ? d.krById.get(o.supportsKrId) : undefined;
    return up ? of(up.objectiveId, seen.add(o.id)) : null;
  };
  return of;
};

/**
 * The report's filters (F11): a unit and everything under it (null = the whole organisation), then search, owner, priority, status and type.
 * Also the picker and filter options.
 */
function scope(d: D, unitId: string | null | undefined, f: ReportFilter, ps: PillarRow[]) {
  const options = [{ value: "", label: d.t("reports.allTeams") }, ...d.units.map((u) => ({ value: u.id, label: u.name }))];
  const root = unitId && d.units.some((u) => u.id === unitId) ? unitId : null;
  const ids = new Set(root ? [root] : []);
  for (let grew = !!root; grew;) { grew = false; for (const u of d.units) if (u.parentId && ids.has(u.parentId) && !ids.has(u.id)) { ids.add(u.id); grew = true; } }
  const pillarOf = pillarFinder(d);
  const inUnit = root ? d.krs.filter((k) => ids.has(k.unitId)) : d.krs;
  const krs = inUnit.filter((k) => {
    const o = d.objs.find((x) => x.id === k.objectiveId);
    return matchesReport({ title: k.title, objective: o?.title ?? "", ownerId: k.ownerId, status: d.row(k).status, kind: o?.kind ?? "committed", pillarId: pillarOf(k.objectiveId) }, f);
  });
  const owners = [...new Map(inUnit.map((k) => [k.ownerId, d.row(k).owner?.name ?? ""])).entries()].filter(([id, n]) => id && n).map(([value, label]) => ({ value: value!, label })).sort((a, b) => a.label.localeCompare(b.label));
  const filters = {
    owners, priorities: [...ps.sort((a, b) => a.sort - b.sort).map((p) => ({ value: p.id, label: p.title })), { value: "none", label: d.t("reports.noPillar") }],
  };
  return { krs, unit: root ?? "", options, filters, pillarOf };
}

/** Reports › Overview: answer tiles, progress and check-in rate by week, health, and the period by strategic pillar. */
export async function reportOverview(ctx: Ctx, periodId?: string, unitId?: string | null, f: ReportFilter = {}) {
  const d0 = await load(ctx, periodId);
  const ps = await db.select().from(pillars).where(eq(pillars.orgId, ctx.org.id));
  const sc = scope(d0, unitId, f, ps);
  const d = { ...d0, krs: sc.krs };
  const { t, ci, week } = d;
  const weeks = weeksOf(d);
  const all = rollup(d.krs, ci, week, weeks);
  const conf = confidenceOf(d.krs, ci, week);
  const pct = (n: number | null) => (n === null ? "—" : `${n}%`);
  const tiles: Tile[] = [
    { id: "progress", question: t("reports.q.progress"), answer: pct(all.progress), tone: all.progress >= 50 ? "on" : all.progress >= 25 ? "risk" : "off", detail: t("reports.a.progress", { n: d.krs.length }) },
    { id: "on", question: t("reports.q.on"), answer: t("home.a.onOf", { on: all.health.on, all: all.health.total }), tone: confidenceTone(conf), detail: t("reports.a.on", { risk: all.health.risk, off: all.health.off, none: all.health.none }) },
    { id: "rate", question: t("reports.q.rate"), answer: pct(all.rate), tone: rateTone(all.rate), detail: t("reports.a.rate", { n: pct(all.avgRate) }) },
    { id: "confidence", question: t("reports.q.confidence"), answer: conf === null ? "—" : String(conf), tone: confidenceTone(conf), detail: t("reports.a.confidence") },
  ];
  const label = (w: string) => t("okr.week", { n: isoWeek(w) });
  const progress: WeekPoint[] = weeks.map((w) => ({ label: label(w), value: d.krs.length ? avgProgress(d.krs, ci, w) : null }));
  const rates: WeekPoint[] = weeks.map((w) => ({ label: label(w), value: checkInRate(d.krs, ci, w) }));
  const pillarOf = sc.pillarOf;
  const byPillar = (pid: string | null) => d.krs.filter((k) => pillarOf(k.objectiveId) === pid);
  const pillarRows = [...ps.sort((a, b) => a.sort - b.sort).map((p) => ({ id: p.id, name: p.title })), { id: "none", name: t("reports.noPillar") }]
    .map((p) => { const ks = byPillar(p.id === "none" ? null : p.id); return group(d, p.id, p.name, t("reports.objectivesN", { n: new Set(ks.map((k) => k.objectiveId)).size }), ks, weeks); })
    .filter((g) => g.krs > 0);
  return { tiles, progress, rates, health: all.health, pillars: pillarRows, krs: d.krs.map(d.row), period: d.per, weeks: weeks.length, unit: { value: sc.unit, options: sc.options }, filters: sc.filters };
}

/** Reports › Teams: each unit's own key results (progress, health, check-in rate) and the check-in heat map by week. */
export async function reportTeams(ctx: Ctx, periodId?: string, unitId?: string | null, f: ReportFilter = {}) {
  const d0 = await load(ctx, periodId);
  const ps = await db.select().from(pillars).where(eq(pillars.orgId, ctx.org.id));
  const sc = scope(d0, unitId, f, ps);
  const d = { ...d0, krs: sc.krs };
  const weeks = weeksOf(d);
  const units = d.units.filter((u) => d.krs.some((k) => k.unitId === u.id));
  const rows = units.map((u) => group(d, u.id, u.name, d.t(`unitType.${u.type}`), d.krs.filter((k) => k.unitId === u.id), weeks));
  const heat: HeatRow[] = units.map((u) => ({ id: u.id, label: u.name, cells: weeks.map((w) => checkInRate(d.krs.filter((k) => k.unitId === u.id), d.ci, w)) }));
  return { rows, heat, weeks: weeks.map((w) => d.t("okr.week", { n: isoWeek(w) })), period: d.per, krs: d.krs.map(d.row), unit: { value: sc.unit, options: sc.options }, filters: sc.filters };
}

/** Reports › Cycles: every period that has OKRs side by side (as of its last week, or now for the current one). */
export async function reportCycles(ctx: Ctx) {
  const ps = await getPeriods(ctx.org.id);
  const out: ReportGroup[] = [];
  for (const p of [...ps].reverse()) {
    const d = await load(ctx, p.id);
    if (!d.krs.length) continue;
    const g = group(d, p.id, p.label, d.t(`period.state.${p.state}`), d.krs, weeksOf(d));
    const scores = d.krs.map((k) => d.row(k).score).filter((s): s is number => typeof s === "number");
    out.push({ ...g, score: p.state === "closed" && scores.length ? Math.round((scores.reduce((s, x) => s + x, 0) / scores.length) * 10) / 10 : null,
      carried2: d.objs.filter((o) => d.objRow(o, []).carryChain).length });
  }
  return out;
}

/** CSV rows: every key result of the period, or the team lines. */
export async function reportCsv(ctx: Ctx, what: "krs" | "teams", periodId?: string): Promise<(string | number | null)[][]> {
  if (what === "teams") {
    const r = await reportTeams(ctx, periodId);
    return [["Team", "Type", "Key results", "Progress %", "On track", "At risk", "Off track", "No check-in", "Checked in this week %", "Average check-in rate %"],
      ...r.rows.map((g) => [g.name, g.sub, g.krs, g.progress, g.on, g.risk, g.off, g.none, g.rate, g.avgRate])];
  }
  const d = await load(ctx, periodId);
  return [["Team", "Objective", "Key result", "Owner", "Start", "Current", "Target", "Progress %", "Status", "Confidence", "Last check-in"],
    ...d.krs.map((k) => { const r = d.row(k); return [r.unitName, r.objective, r.title, r.owner?.name ?? "", formatValue(k.startValue, k.format), formatValue(r.value ?? k.startValue, k.format), formatValue(k.target, k.format), r.progress, d.t(`okr.status.${r.status ?? "none"}`), r.confidence ?? "", r.lastCheckIn ?? ""]; })];
}


/** Reports › Mid-cycle review (F10): the week against the period, objectives against the expected pace, what needs attention and confidence by week. */
export async function reportReview(ctx: Ctx, periodId?: string, opts: { company?: boolean } = {}) {
  const all = await load(ctx, periodId);
  // Board pack: only the top unit's (company) objectives and their key results.
  const top = new Set(all.objs.filter((o) => !all.unitById.get(o.unitId)?.parentId).map((o) => o.id));
  const d = opts.company ? { ...all, objs: all.objs.filter((o) => top.has(o.id)), krs: all.krs.filter((k) => top.has(k.objectiveId)) } : all;
  const { t, ci, week } = d;
  if (!d.period) return { period: d.per, week: 0, weeks: 0, expected: 0, objectives: [], attention: [], confidence: [], krs: [], moved: [] };
  const n = Math.min(d.period.weeks, Math.max(1, periodWeek(d.period, week)));
  const expected = expectedPct(n, d.period.weeks);
  const objectives: ReviewObjective[] = d.objs.map((o): ReviewObjective | null => {
    const ks = d.krs.filter((k) => k.objectiveId === o.id);
    if (!ks.length) return null;
    const progress = Math.round(ks.reduce((a, k) => a + krState(k, ci, week).progress, 0) / ks.length);
    const then = avgProgress(ks, ci, addWeeks(week, -4));
    return { id: o.id, title: o.title, unitName: d.unitById.get(o.unitId)?.name ?? "", progress, expected, gap: progress - expected, owner: d.p(o.ownerId)?.name ?? "", trend: progress - then };
  }).filter((x): x is ReviewObjective => !!x).sort((a, b) => a.gap - b.gap);
  const now = new Date();
  const att: AttentionRow[] = d.krs.map((k) => {
    const r = d.row(k);
    const why = attention({ status: r.status, stale: isStale(latest(k.id, ci, week)?.createdAt ?? null, now, d.period!.start), riskFlag: !!r.riskFlag, confidenceDrop: !!r.confidenceDrop, pendingChange: !!r.pendingChange });
    return { id: k.id, title: k.title, unitName: r.unitName, owner: r.owner, status: r.status, reasons: why.map((w) => t(`review.reason.${w}`)), note: latest(k.id, ci, week)?.note || null };
  }).filter((a) => a.reasons.length).sort((a, b) => b.reasons.length - a.reasons.length);
  const confidence: WeekPoint[] = confidenceSeries(d.krs, ci, weeksOf(d)).map((x) => ({ label: t("okr.week", { n: isoWeek(x.week) }), value: x.value }));
  // What moved since last week (for the drafted review, F10/F11).
  const prev = addWeeks(week, -1);
  const moved = d.krs.map((k) => ({ title: k.title, from: krState(k, ci, prev).progress, to: krState(k, ci, week).progress }));
  return { period: d.per, week: n, weeks: d.period.weeks, expected, objectives, attention: att, confidence, krs: d.krs.map(d.row), moved };
}

export type SavedReport = { id: string; name: string; query: string; shared: boolean; owner: string; mine: boolean; emailWeekly?: boolean };

/** My saved reports and those shared with everyone, by name. */
export async function savedReportsOf(ctx: Ctx): Promise<SavedReport[]> {
  const [rows, ps] = await Promise.all([
    db.select().from(savedReports).where(and(eq(savedReports.orgId, ctx.org.id), or(eq(savedReports.ownerId, ctx.me.id), eq(savedReports.shared, true)))),
    db.select({ id: people.id, name: people.name }).from(people).where(eq(people.orgId, ctx.org.id)),
  ]);
  return rows.map((r) => ({ id: r.id, name: r.name, query: r.query, shared: r.shared, emailWeekly: r.emailWeekly, owner: ps.find((p) => p.id === r.ownerId)?.name ?? "", mine: r.ownerId === ctx.me.id })).sort((a, b) => a.name.localeCompare(b.name));
}


export type AnnotationRow = { id: string; on: string; label: string; unit: string | null; canDelete: boolean };
/** F11: the dated events shown on charts, newest first, with whether the viewer may remove each; and the scopes the viewer may add to. */
export async function annotationsOf(ctx: Ctx): Promise<{ rows: AnnotationRow[]; units: { value: string; label: string }[]; canAdd: boolean }> {
  const [rows, us] = await Promise.all([
    db.select().from(annotations).where(eq(annotations.orgId, ctx.org.id)),
    db.select({ id: units.id, name: units.name }).from(units).where(eq(units.orgId, ctx.org.id)),
  ]);
  const mayAdd = (unitId: string) => ctx.actor.isAdmin || ctx.actor.leadOf.includes(unitId);
  return {
    rows: rows.sort((a, b) => b.on.localeCompare(a.on)).map((a) => ({ id: a.id, on: a.on, label: a.label, unit: a.unitId ? us.find((u) => u.id === a.unitId)?.name ?? null : null, canDelete: ctx.actor.isAdmin || (!!a.unitId && ctx.actor.leadOf.includes(a.unitId)) })),
    units: us.filter((u) => mayAdd(u.id)).sort((a, b) => a.name.localeCompare(b.name)).map((u) => ({ value: u.id, label: u.name })),
    canAdd: ctx.actor.isAdmin || ctx.actor.leadOf.length > 0,
  };
}
