import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { risks, committees, boardPacks, investorUpdates, templates, meetings, meetingTemplates, decisions, kpis, units } from "@/db/schema";
import { getPeople } from "./queries";
import { planVM } from "./planView";
import { getCompanyFoundation } from "./strategy";
import { kpiStatus, initiativeTone } from "@/lib/domain/progress";
import { riskScore, riskTrend, riskTone, sortRisks, packReads, preReadDue } from "@/lib/domain/governance";
import type { PackSection } from "@/lib/domain/enums";
import type { Ctx } from "./context";

const today = () => new Date().toISOString().slice(0, 10);
const peopleMap = async (ctx: Ctx) => Object.fromEntries((await getPeople(ctx.org.id)).map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color, title: p.title }]));

export async function risksVM(ctx: Ctx) {
  const [rows, ppl] = await Promise.all([db.select().from(risks).where(eq(risks.orgId, ctx.org.id)), peopleMap(ctx)]);
  return { risks: sortRisks(rows).map((r) => ({ id: r.id, name: r.name, category: r.category, ownerId: r.ownerId, likelihood: r.likelihood, impact: r.impact, score: riskScore(r), tone: riskTone(riskScore(r)), prevScore: (r.prevLikelihood ?? r.likelihood) * (r.prevImpact ?? r.impact), trend: riskTrend(r), mitigation: r.mitigation, status: r.status })), people: ppl };
}

async function board(ctx: Ctx) {
  const cs = await db.select().from(committees).where(eq(committees.orgId, ctx.org.id)).orderBy(asc(committees.sort));
  return { all: cs, board: cs.find((c) => c.isBoard) ?? null };
}

/** Meetings that belong to the board (their series is linked to the board committee). */
async function boardMeetings(ctx: Ctx) {
  const { board: b } = await board(ctx);
  if (!b) return [];
  const tpls = await db.select({ id: meetingTemplates.id }).from(meetingTemplates).where(and(eq(meetingTemplates.orgId, ctx.org.id), eq(meetingTemplates.committeeId, b.id)));
  if (!tpls.length) return [];
  return db.select().from(meetings).where(and(eq(meetings.orgId, ctx.org.id), inArray(meetings.templateId, tpls.map((x) => x.id)))).orderBy(asc(meetings.date));
}

export async function committeesVM(ctx: Ctx) {
  const [{ all }, ppl, tpls, ms] = await Promise.all([board(ctx), peopleMap(ctx), db.select().from(meetingTemplates).where(eq(meetingTemplates.orgId, ctx.org.id)), db.select().from(meetings).where(eq(meetings.orgId, ctx.org.id)).orderBy(asc(meetings.date))]);
  const next = (cid: string) => { const ids = tpls.filter((t) => t.committeeId === cid).map((t) => t.id); return ms.find((m) => m.templateId && ids.includes(m.templateId) && m.date >= today()) ?? null; };
  return { committees: all.map((c) => ({ id: c.id, name: c.name, isBoard: c.isBoard, chairId: c.chairId, memberIds: c.memberIds, cadence: c.cadence, charter: c.charter, next: next(c.id) && { id: next(c.id)!.id, date: next(c.id)!.date } })), people: ppl };
}

export async function reportTemplatesVM(ctx: Ctx) {
  const rows = await db.select().from(templates).where(and(eq(templates.orgId, ctx.org.id), eq(templates.type, "report")));
  return rows.map((t) => ({ id: t.id, name: t.name, kind: t.category === "board" ? "board" : "report", description: t.description, sections: ((t.body as { sections?: PackSection[] })?.sections ?? []), system: t.source === "betelos" }));
}

export async function packsVM(ctx: Ctx) {
  const [packs, bms, tpls, decs, { board: b }, ppl] = await Promise.all([
    db.select().from(boardPacks).where(eq(boardPacks.orgId, ctx.org.id)),
    boardMeetings(ctx), reportTemplatesVM(ctx),
    db.select({ meetingId: decisions.meetingId, id: decisions.id, title: decisions.title, status: decisions.status, proposedBy: decisions.proposedBy }).from(decisions).where(eq(decisions.orgId, ctx.org.id)),
    board(ctx), peopleMap(ctx),
  ]);
  const directors = b?.memberIds ?? [];
  const meet = (id: string | null) => bms.find((m) => m.id === id) ?? null;
  const next = bms.find((m) => m.date >= today()) ?? null;
  const nextPack = next ? packs.find((p) => p.meetingId === next.id) ?? null : null;
  const rows = packs.map((p) => {
    const m = meet(p.meetingId);
    const rd = packReads(directors, p.preparedBy, p.reads);
    return { id: p.id, name: p.name, status: p.status, date: m?.date ?? null, template: tpls.find((t) => t.id === p.templateId)?.name ?? "", sections: p.sections.filter((s) => s.on).map((s) => s.key), read: rd.filter((r) => r.readAt).length, readers: rd.length, resolutions: decs.filter((d) => m && d.meetingId === m.id).length };
  }).sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const now = today();
  return {
    packs: rows, templates: tpls, people: ppl,
    /** Overview: decisions to vote and the next board meetings with the days until them. */
    toVote: decs.filter((d) => d.status === "proposed").map((d) => ({ id: d.id, title: d.title, by: d.proposedBy })),
    upcoming: bms.filter((m) => m.date >= now).slice(0, 3).map((m) => ({ id: m.id, name: m.name, date: m.date, days: Math.round((Date.parse(`${m.date}T00:00:00Z`) - Date.parse(`${now}T00:00:00Z`)) / 864e5) })),
    boardMeetings: bms.map((m) => ({ id: m.id, name: m.name, date: m.date })),
    next: next && {
      id: next.id, name: next.name, date: next.date, time: next.time, due: preReadDue(next.date), packId: nextPack?.id ?? null,
      checks: {
        drafted: !!nextPack, sent: nextPack?.status === "sent",
        resolutions: decs.some((d) => d.meetingId === next.id),
        allRead: !!nextPack && packReads(directors, nextPack.preparedBy, nextPack.reads).every((r) => r.readAt),
      },
    },
  };
}

/** One board pack with everything its sections show, computed here (pages never compute). */
export async function packVM(ctx: Ctx, id: string) {
  const [p] = await db.select().from(boardPacks).where(and(eq(boardPacks.orgId, ctx.org.id), eq(boardPacks.id, id)));
  if (!p) return null;
  const [bms, plan, ks, rs, decs, us, fnd, ms, { board: b }, ppl, allTpls] = await Promise.all([
    boardMeetings(ctx), planVM(ctx), db.select().from(kpis).where(eq(kpis.orgId, ctx.org.id)),
    db.select().from(risks).where(eq(risks.orgId, ctx.org.id)),
    p.meetingId ? db.select().from(decisions).where(and(eq(decisions.orgId, ctx.org.id), eq(decisions.meetingId, p.meetingId))).orderBy(desc(decisions.createdAt)) : [],
    db.select().from(units).where(eq(units.orgId, ctx.org.id)).orderBy(asc(units.sort)),
    getCompanyFoundation(ctx),
    db.select().from(meetings).where(eq(meetings.orgId, ctx.org.id)).orderBy(asc(meetings.date)),
    board(ctx), peopleMap(ctx), reportTemplatesVM(ctx),
  ]);
  const m = bms.find((x) => x.id === p.meetingId) ?? null;
  const krSt = plan.keyResults.map((k) => k.status);
  const objP = plan.objectives.map((o) => ({ name: o.name, progress: plan.progress.obj[o.id]?.progress ?? 0 })).sort((a, b) => a.progress - b.progress);
  const openRisks = sortRisks(rs.filter((r) => r.status === "open"));
  const kpiRow = (k: typeof ks[number]) => ({ id: k.id, name: k.name, unitLabel: k.unitLabel, value: k.value, previous: k.history.length > 1 ? k.history[k.history.length - 2] ?? null : null, target: k.target, status: kpiStatus(k), history: k.history });
  const tplSeries = await db.select({ id: meetingTemplates.id, cadence: meetingTemplates.cadence }).from(meetingTemplates).where(eq(meetingTemplates.orgId, ctx.org.id));
  const frequent = new Set(tplSeries.filter((t) => /week/i.test(t.cadence)).map((t) => t.id));
  const directors = b?.memberIds ?? [];
  const iniOrder: Record<string, number> = { delayed: 0, under_review: 1 };
  return {
    pack: { id: p.id, name: p.name, status: p.status, sentAt: p.sentAt, sections: p.sections, asks: p.asks, preparedBy: p.preparedBy, templateId: p.templateId },
    meeting: m && { id: m.id, name: m.name, date: m.date, time: m.time, due: preReadDue(m.date) },
    reads: packReads(directors, p.preparedBy, p.reads),
    isDirector: directors.includes(ctx.me.id),
    readByMe: !!p.reads[ctx.me.id],
    people: ppl, templates: allTpls,
    data: {
      exec: { krs: krSt.length, on: krSt.filter((s) => s === "on_track" || s === "completed").length, atRisk: krSt.filter((s) => s === "at_risk").length, off: krSt.filter((s) => s === "off_track").length, lowest: objP.slice(0, 3), resolutions: decs.filter((d) => d.status === "proposed").length, highRisks: openRisks.filter((r) => riskScore(r) >= 15).length },
      foundation: { purpose: fnd?.purpose ?? "", ambition: (fnd?.items ?? []).filter((i) => i.section === "ambition").map((i) => `${i.key}${i.value ? `: ${i.value}` : ""}`), values: (fnd?.items ?? []).filter((i) => i.section === "value").map((i) => i.key) },
      strategy: plan.pillars.map((g) => {
        const os = plan.objectives.filter((o) => o.pillarId === g.id);
        const st = os.map((o) => plan.progress.obj[o.id]?.status);
        return { id: g.id, name: g.name, objectives: os.length, progress: plan.progress.pillar[g.id]?.progress ?? 0, on: st.filter((s) => s === "on_track" || s === "completed").length, atRisk: st.filter((s) => s === "at_risk").length, off: st.filter((s) => s === "off_track").length };
      }),
      kpi: ks.map(kpiRow),
      fin: ks.filter((k) => /€|NOK|\$/.test(k.unitLabel) || /revenue|margin|cost|cash|burn|ebitda|arr|mrr/i.test(k.name)).map(kpiRow),
      ini: plan.initiatives.filter((i) => i.status !== "completed").sort((a, b) => (iniOrder[a.status] ?? 2) - (iniOrder[b.status] ?? 2)).slice(0, 8).map((i) => ({ id: i.id, name: i.name, ownerId: i.ownerId, status: i.status, tone: initiativeTone(i.status), progress: i.progress, due: i.due })),
      risks: openRisks.slice(0, 6).map((r) => ({ id: r.id, name: r.name, category: r.category, ownerId: r.ownerId, likelihood: r.likelihood, impact: r.impact, score: riskScore(r), tone: riskTone(riskScore(r)), trend: riskTrend(r), mitigation: r.mitigation })),
      heat: openRisks.map((r) => ({ id: r.id, name: r.name, likelihood: r.likelihood, impact: r.impact, score: riskScore(r) })),
      res: decs.map((d) => ({ id: d.id, title: d.title, status: d.status, proposedBy: d.proposedBy, votes: d.votes })),
      team: { units: us.filter((u) => u.type === "department").map((u) => ({ id: u.id, name: u.name, leadId: u.leadId, headcount: u.headcount })), total: us.find((u) => !u.parentId)?.headcount ?? 0 },
      next: ms.filter((x) => x.date >= today() && !(x.templateId && frequent.has(x.templateId))).slice(0, 6).map((x) => ({ id: x.id, name: x.name, date: x.date })),
    },
  };
}
export type PackVM = NonNullable<Awaited<ReturnType<typeof packVM>>>;

export async function investorUpdatesVM(ctx: Ctx) {
  const [rows, ks] = await Promise.all([
    db.select().from(investorUpdates).where(eq(investorUpdates.orgId, ctx.org.id)).orderBy(desc(investorUpdates.month)),
    db.select().from(kpis).where(eq(kpis.orgId, ctx.org.id)),
  ]);
  return {
    updates: rows.map((u) => ({ id: u.id, month: u.month, status: u.status, publishedAt: u.publishedAt, highlights: u.highlights, lowlights: u.lowlights, asks: u.asks, thanks: u.thanks, kpiIds: u.kpiIds, recipients: u.recipients, opened: u.opened })),
    kpis: ks.map((k) => ({ id: k.id, name: k.name, unitLabel: k.unitLabel, value: k.value, previous: k.history.length > 1 ? k.history[k.history.length - 2] ?? null : null, direction: k.direction })),
  };
}

