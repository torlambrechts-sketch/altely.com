import "server-only";
import { initiativeThreads } from "./initiatives";
import { teamRetros } from "./retro";
import { closeReadiness, canSeeCloseReadiness } from "@/lib/domain/cycleOverview";
import { eq, asc } from "drizzle-orm";
import { db } from "@/db/client";
import { pillars } from "@/db/schema";
import type { Ctx } from "./context";
import { load, myTeams, okrOptions, periodPick } from "./home";
import { getPeriods } from "./periods";
import { lastWeek } from "@/lib/domain/periods";
import { treeOrder, descendantIds } from "@/lib/domain/units";
import { avgProgress, health, avgConfidence, addWeeks, expectedPct } from "@/lib/domain/okr";
import { checkInRate } from "@/lib/domain/reports";
import { objectiveScore } from "@/lib/domain/grading";
import { onTrackShare, sumCounts } from "@/lib/domain/heat";
import { periodWeek, supportCount, byPillar, alignment as align } from "@/lib/domain/strategy";
import type { KrRow, ObjectiveRow, PillarCard, P } from "@/components/betelos/home/types";

const DAY = 86_400_000;
const date = (iso: string, o: Intl.DateTimeFormatOptions, loc = "en-GB") => new Date(`${iso}T00:00:00Z`).toLocaleDateString(loc, { ...o, timeZone: "UTC" });
const dm = (iso: string) => date(iso, { day: "numeric", month: "short" });
const my = (iso: string) => date(iso, { month: "short", year: "numeric" }, "en-US");
const plusDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

/** Strategy › Foundation: purpose, ambition, pillars with their company objectives, how we work and the strategy period. */
export async function foundation(ctx: Ctx) {
  const d = await load(ctx);
  const s = d.strategy;
  if (!s) return null;
  const ps = await db.select().from(pillars).where(eq(pillars.orgId, ctx.org.id)).orderBy(asc(pillars.sort));
  const rows = new Map<string, KrRow>();
  const cards: PillarCard[] = ps.map((p) => ({
    id: p.id, title: p.title, tone: p.tone, owner: d.p(p.ownerId),
    objectives: d.objs.filter((o) => o.pillarId === p.id).map((o) => ({
      id: o.id, title: o.title,
      krs: d.krs.filter((k) => k.objectiveId === o.id).map((k) => { const r = d.row(k); rows.set(r.id, r); return r; }),
    })),
  }));
  const period = d.period;
  const owner: P | null = d.p(s.ownerId);
  return {
    edit: { purpose: s.purpose, ambition: s.ambition, howWeWork: s.howWeWork }, canEdit: ctx.actor.isAdmin,
    purpose: s.purpose, ambition: s.ambition, horizon: s.horizon, pillars: cards, howWeWork: s.howWeWork, krs: [...rows.values()],
    discussion: cards.flatMap((c) => c.objectives.flatMap((o) => [
      ...(d.objRow(d.objs.find((x) => x.id === o.id)!, []).discussion ?? []).map((th) => ({ ...th, on: c.title, item: `kr:${o.krs[0]?.id ?? ""}` })),
      ...o.krs.flatMap((k) => (k.discussion ?? []).map((th) => ({ ...th, on: k.title, item: `kr:${k.id}` }))),
    ])).filter((th) => th.kind === "comment"),
    period: {
      horizon: [s.horizon, s.horizonStart && s.horizonEnd ? `${my(s.horizonStart)} – ${my(s.horizonEnd)}` : ""].filter(Boolean).join(" · "),
      current: period && d.per ? d.t("strategy.currentPeriod", { label: d.per.label, from: dm(period.start), to: dm(plusDays(period.start, period.weeks * 7 - 1)), n: periodWeek(period, d.week), of: period.weeks }) : "",
      nextReview: [s.nextReview, s.nextReviewOn ? dm(s.nextReviewOn) : ""].filter(Boolean).join(" · "),
      owner, ownerNote: s.ownerNote,
      published: s.publishedOn ? dm(s.publishedOn) : null,
      readers: d.t("strategy.readersAll", { n: d.people.length }),
    },
  };
}

/** Which units the Outline shows: my teams, the whole organisation, or one unit and everything under it. */
export type OutlineScope = "mine" | "all" | string;

type Loaded = Awaited<ReturnType<typeof load>>;
/** "Q2 FY27 · week 10 of 13", "Q1 FY27 · closed", "Q3 FY27 · next". */
const periodText = (d: Loaded) => {
  if (!d.per) return "";
  if (d.per.state !== "current" || !d.period) return `${d.per.label} · ${d.t(`period.state.${d.per.state}`)}`;
  return `${d.per.label} · ${d.t("strategy.weekOf", { n: periodWeek(d.period, d.week), of: d.period.weeks })}`;
};

/** Execution › Outline: objectives → key results for the chosen units, in org-chart order. */
export async function outline(ctx: Ctx, scope: OutlineScope, periodId?: string, opts: { retros?: boolean } = {}) {
  const d = await load(ctx, periodId);
  const mine = await myTeams(ctx);
  const ordered = treeOrder(d.units);
  const unitIds = new Set(
    scope === "all" ? ordered.map((u) => u.id)
      : scope !== "mine" && d.unitById.has(scope) ? descendantIds(d.units, scope)
        : mine.map((u) => u.id),
  );
  const rank = new Map(ordered.map((u, i) => [u.id, i]));
  const objs = d.objs.filter((o) => unitIds.has(o.unitId)).sort((a, b) => rank.get(a.unitId)! - rank.get(b.unitId)! || a.sort - b.sort);
  const objectives: ObjectiveRow[] = objs.map((o) => {
    const ks = d.krs.filter((k) => k.objectiveId === o.id);
    return { ...d.objRow(o, ks.map((k) => k.id)), progress: avgProgress(ks, d.ci, d.week) };
  });
  // Rows for the drawer: the shown key results plus the ones they support.
  const ids = new Set([...objectives.flatMap((o) => o.krIds), ...objectives.flatMap((o) => (o.supports ? [o.supports.krId] : []))]);
  const retros = opts.retros ? await teamRetros(ctx, d, unitIds) : null;
  const scopeName = scope === "all" ? d.t("outline.all") : scope !== "mine" && d.unitById.has(scope) ? d.unitById.get(scope)!.name : mine.map((u) => u.name).join(" + ");
  return {
    edit: await okrOptions(ctx, d),
    objectives, krs: d.krs.filter((k) => ids.has(k.id)).map(d.row),
    /** The key results in scope (not the ones they support), for the Kanban. */
    boardKrIds: objectives.flatMap((o) => o.krIds),
    kicker: [scopeName, periodText(d)].filter(Boolean).join(" · "),
    period: periodPick(d), nextLabel: d.nextLabel,
    /** Close: team retrospectives and confidence accuracy for the units in scope. */
    retros,
    /** AC54: every unit in scope, in tree order (Planning lists teams without drafts too). */
    units: ordered.filter((u) => unitIds.has(u.id)).map((u) => ({ id: u.id, name: u.name })),
    /** AC55: close readiness per team, for admins and leads of top-level units. */
    readiness: retros && canSeeCloseReadiness(ctx.actor, d.units)
      ? closeReadiness(ordered.filter((u) => unitIds.has(u.id)), objectives.map((o) => ({ unitId: o.unitId ?? null, graded: !!o.graded, decision: o.decision ?? null })), new Set(retros.rows.filter((r) => r.retro?.done).map((r) => r.unitId)))
      : null,
    scope: scope === "all" || (scope !== "mine" && d.unitById.has(scope)) ? scope : "mine",
    options: [
      { value: "mine", label: d.t("outline.mine") },
      { value: "all", label: d.t("outline.all") },
      ...ordered.map((u) => ({ value: u.id, label: `${"  ".repeat(u.depth)}${u.name}` })),
    ],
  };
}

/** Strategy › Company OKRs: the top unit's objectives grouped by pillar, each with how many objectives support it. */
export async function companyOkrs(ctx: Ctx, periodId?: string) {
  const d = await load(ctx, periodId);
  const top = treeOrder(d.units)[0];
  const ps = await db.select().from(pillars).where(eq(pillars.orgId, ctx.org.id)).orderBy(asc(pillars.sort));
  const own = top ? d.objs.filter((o) => o.unitId === top.id).sort((a, b) => a.sort - b.sort) : [];
  const toRow = (o: (typeof own)[number]): ObjectiveRow => {
    const ks = d.krs.filter((k) => k.objectiveId === o.id);
    const krIds = ks.map((k) => k.id);
    return { ...d.objRow(o, krIds), progress: avgProgress(ks, d.ci, d.week), supportedBy: supportCount(krIds, d.objs) };
  };
  const groups = byPillar(ps.map((p) => p.id), own).map((g) => {
    const p = ps.find((x) => x.id === g.pillarId);
    return { id: g.pillarId ?? "none", title: p?.title ?? d.t("company.noPillar"), owner: p ? d.p(p.ownerId) : null, objectives: g.objs.map(toRow) };
  }).filter((g) => g.id !== "none" || g.objectives.length);
  const ids = new Set(groups.flatMap((g) => g.objectives.flatMap((o) => o.krIds)));
  // Map (AC31–33): the team objectives that support each company objective's key results, and what the link form may offer.
  const teamObjs = d.objs.filter((o) => o.unitId !== top?.id);
  // F2/F5: links are many-to-many; the map draws the main link, or the first extra one that points at a company key result.
  const linksOf = (o: (typeof teamObjs)[number]) => [o.supportsKrId, ...o.alsoSupports].filter((x): x is string => !!x);
  const linkOf = (o: (typeof teamObjs)[number]) => linksOf(o).find((k) => ids.has(k)) ?? o.supportsKrId;
  const teamRow = (o: (typeof teamObjs)[number]) => {
    const ks = d.krs.filter((k) => k.objectiveId === o.id);
    return { id: o.id, title: o.title, unitId: o.unitId, unitName: d.units.find((u) => u.id === o.unitId)?.name ?? "", owner: d.p(o.ownerId), progress: avgProgress(ks, d.ci, d.week), supportsKrId: linkOf(o) };
  };
  // AC95/AC101: progress and confidence by week of the period, for cards and side panels.
  const weeksSoFar = d.period ? periodWeek(d.period, d.week) : 1;
  const weekly = (ks: typeof d.krs) => {
    const ws = Array.from({ length: weeksSoFar }, (_, i) => addWeeks(d.week, i - weeksSoFar + 1));
    return { progress: ws.map((w) => avgProgress(ks, d.ci, w)), confidence: ws.map((w) => avgConfidence(ks, d.ciRaw, w)) };
  };
  const krsOf = (objIds: string[]) => d.krs.filter((k) => objIds.includes(k.objectiveId));
  const teamUnits = [...new Set(teamObjs.filter((o) => linksOf(o).some((k) => ids.has(k))).map((o) => o.unitId))].map((uid) => {
    const os = teamObjs.filter((o) => o.unitId === uid);
    const ks = krsOf(os.map((o) => o.id));
    return { id: uid, name: d.units.find((u) => u.id === uid)?.name ?? "", objectives: os.length, krs: ks.length, shared: ks.filter((k) => ids.has(k.id)).length,
      status: health(ks, d.ci, d.week), weekly: weekly(ks) };
  });
  const map = {
    /** AC101: weekly series for the company card and each company objective, and the teams for the Teams switch. */
    weekly: { company: weekly(d.krs.filter((k) => ids.has(k.id))), ...Object.fromEntries([...own, ...teamObjs.filter((o) => linksOf(o).some((k) => ids.has(k)))].map((o) => [o.id, weekly(krsOf([o.id]))])) } as Record<string, { progress: number[]; confidence: (number | null)[] }>,
    units: teamUnits,
    periodId: d.per?.id ?? null,
    company: { name: top?.name ?? "", period: periodText(d) },
    pillars: ps.map((p) => ({ id: p.id, title: p.title })),
    teams: teamObjs.filter((o) => linksOf(o).some((k) => ids.has(k))).map(teamRow),
    /** Team objectives the viewer may link (edit rights), grouped by team in the form. */
    linkable: teamObjs.filter((o) => d.objRow(o, []).canEdit).map(teamRow),
    supported: [...ids].filter((k) => teamObjs.some((o) => linksOf(o).includes(k))),
  };
  // P1 overview: the company key results' progress against expected, status split, average confidence and its weekly change, check-in rate.
  const cks = d.krs.filter((k) => ids.has(k.id));
  const conf = avgConfidence(cks, d.ciRaw, d.week), confPrev = avgConfidence(cks, d.ciRaw, addWeeks(d.week, -1));
  const overview = {
    progress: avgProgress(cks, d.ci, d.week), expected: d.period ? expectedPct(periodWeek(d.period, d.week), d.period.weeks) : null,
    health: health(cks, d.ci, d.week), confidence: conf, confidenceChange: conf != null && confPrev != null ? Math.round((conf - confPrev) * 10) / 10 : null,
    checkInRate: checkInRate(cks, d.ciRaw, d.week),
  };
  return {
    map, overview,
    edit: await okrOptions(ctx, d), groups, krs: d.krs.filter((k) => ids.has(k.id)).map(d.row),
    objectives: groups.flatMap((g) => g.objectives),
    kicker: [top?.name, periodText(d)].filter(Boolean).join(" · "),
    period: periodPick(d),
  };
}

/** Strategy › History: each closed period, newest first, with how it ended (progress, status of its key results) and its company objectives. */
export async function history(ctx: Ctx) {
  const closed = (await getPeriods(ctx.org.id)).filter((p) => p.state === "closed").reverse();
  return Promise.all(closed.map(async (p) => {
    const d = await load(ctx, p.id);
    const top = treeOrder(d.units)[0];
    const company = d.objs.filter((o) => o.unitId === top?.id).sort((a, b) => a.sort - b.sort).map((o) => {
      const ks = d.krs.filter((k) => k.objectiveId === o.id);
      return { ...d.objRow(o, ks.map((k) => k.id)), progress: avgProgress(ks, d.ci, d.week), supportedBy: supportCount(ks.map((k) => k.id), d.objs) };
    });
    const ids = new Set(company.flatMap((o) => o.krIds));
    return {
      id: p.id, label: p.label, dates: `${dm(p.startOn)} – ${date(plusDays(lastWeek(p), 6), { day: "numeric", month: "short", year: "numeric" })}`,
      objectives: d.objs.length, krCount: d.krs.length, progress: avgProgress(d.krs, d.ci, d.week), health: health(d.krs, d.ci, d.week),
      score: objectiveScore(d.krs.map((k) => d.row(k).score ?? 0)),
      company, krs: d.krs.filter((k) => ids.has(k.id)).map(d.row),
    };
  }));
}

/** Strategy › Alignment (F5): units × pillars, each cell the objectives that serve that pillar (directly or through what they support); coverage per pillar and the objectives not linked to any. */
export async function alignmentMatrix(ctx: Ctx, periodId?: string) {
  const d = await load(ctx, periodId);
  const ps = await db.select().from(pillars).where(eq(pillars.orgId, ctx.org.id)).orderBy(asc(pillars.sort));
  const krObjective = new Map(d.krs.map((k) => [k.id, k.objectiveId]));
  const a = align(d.objs, krObjective, ps.map((p) => p.id));
  const units = treeOrder(d.units).filter((u) => d.objs.some((o) => o.unitId === u.id));
  const objRows = new Map(d.objs.map((o) => [o.id, d.objRow(o, d.krs.filter((k) => k.objectiveId === o.id).map((k) => k.id))]));
  const cols = [...ps.map((p) => ({ id: p.id, title: p.title })), { id: "none", title: d.t("align.none") }];
  return {
    cols: cols.map((c) => ({ ...c, coverage: a.coverage[c.id] ?? 0 })),
    rows: units.map((u) => ({ id: u.id, name: u.name, depth: u.depth, cells: cols.map((c) => a.cell(u.id, c.id).map((o) => ({ id: o.id, title: o.title, status: health(d.krs.filter((k) => k.objectiveId === o.id), d.ci, d.week) }))) })),
    objectives: [...objRows.values()], krs: d.krs.map(d.row), edit: await okrOptions(ctx, d), period: periodPick(d),
  };
}

/** Execution › Strategy: the given objectives grouped under the pillar they serve (directly or through what they support); the rest last. */
/** Each objective's strategic priority (pillar) this period, in pillar order; objectives under no pillar are left out. */
export async function pillarMap(ctx: Ctx, periodId?: string): Promise<Record<string, { key: string; label: string; order: number }>> {
  const a = await alignmentMatrix(ctx, periodId);
  const out: Record<string, { key: string; label: string; order: number }> = {};
  for (const r of a.rows) r.cells.forEach((cell, i) => cell.forEach((o) => { const c = a.cols[i]!; if (!out[o.id] && c.id !== "none") out[o.id] = { key: c.id, label: c.title, order: i }; }));
  return out;
}

export async function pillarGroups(ctx: Ctx, objectives: ObjectiveRow[], periodId?: string) {
  const a = await alignmentMatrix(ctx, periodId);
  const pillarOf = new Map<string, string>();
  for (const r of a.rows) r.cells.forEach((cell, i) => cell.forEach((o) => { if (!pillarOf.has(o.id)) pillarOf.set(o.id, a.cols[i]!.id); }));
  return a.cols.map((c) => ({ id: c.id, title: c.id === "none" ? ctx.t["align.none"] ?? "Not linked" : c.title, objectives: objectives.filter((o) => (pillarOf.get(o.id) ?? "none") === c.id) }))
    .filter((g) => g.objectives.length);
}

/** Execution › Heat map: each unit with OKRs against each pillar, as the share of key results on track (null = no rated key results). */
export async function okrHeatMap(ctx: Ctx, periodId?: string) {
  const a = await alignmentMatrix(ctx, periodId);
  return {
    cols: a.cols.map((c) => c.title),
    rows: a.rows.map((r) => ({ id: r.id, label: `${"  ".repeat(r.depth)}${r.name}`, cells: r.cells.map((cell) => (cell.length ? onTrackShare(sumCounts(cell.map((o) => o.status))) : null)) })),
  };
}

/** Alignment › Chart: the org chart, each unit with its objectives and key results this period and how they are doing. */
export async function orgChart(ctx: Ctx, periodId?: string) {
  const d = await load(ctx, periodId);
  return d.units.map((u) => {
    const objs = d.objs.filter((o) => o.unitId === u.id);
    const ks = d.krs.filter((k) => objs.some((o) => o.id === k.objectiveId));
    return { id: u.id, name: u.name, parentId: u.parentId ?? null, type: u.type, objectives: objs.length, krs: ks.length, health: health(ks, d.ci, d.week) };
  });
}
export type OrgChartUnit = Awaited<ReturnType<typeof orgChart>>[number];

/** P11 planning board extras: how many planned objectives serve each strategic priority (coverage strip) and the open asks between teams, which must be settled before the cycle starts. */
export async function planningExtras(ctx: Ctx, periodId: string) {
  const [a, d, kickoff] = await Promise.all([alignmentMatrix(ctx, periodId), load(ctx, periodId), initiativeThreads(ctx, [periodId], "period")]);
  // AC51: planned objectives linked to no strategic priority (the "Not linked" column of Strategy › Alignment).
  const unlinked = a.cols.find((c) => c.id === "none")?.coverage ?? 0;
  return { kickoff: kickoff[periodId] ?? [], unlinked, coverage: a.cols.filter((c) => c.id !== "none").map((c) => ({ id: c.id, title: c.title, n: c.coverage })), asks: d.asksTo(d.units.map((u) => u.id)).filter((f) => f.status === "open") };
}
