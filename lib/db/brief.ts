import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { decisions, initiativeSpend } from "@/db/schema";
import { getPlan } from "./strategy";
import { getPeople } from "./queries";
import { asOfDate } from "@/lib/domain/heatmap";
import { initiativeTone, krProgress } from "@/lib/domain/progress";
import { byMonth, money, reportedThrough, yearMonths, type BriefIni, type SpendRow } from "@/lib/domain/brief";
import { canEditStrategy } from "@/lib/domain/permissions";
import type { Ctx } from "./context";

/** All money rows of the org (k€ per initiative per month). */
export async function spendRows(ctx: Ctx): Promise<SpendRow[]> {
  return db.select({ initiativeId: initiativeSpend.initiativeId, month: initiativeSpend.month, plan: initiativeSpend.plan, actual: initiativeSpend.actual })
    .from(initiativeSpend).where(eq(initiativeSpend.orgId, ctx.org.id));
}

/** Lab › Executive brief: every portfolio (pillar) and its initiatives against plan, spend by month, open decisions. */
export async function briefVM(ctx: Ctx) {
  const [plan, ppl, rows, decs] = await Promise.all([
    getPlan(ctx), getPeople(ctx.org.id), spendRows(ctx),
    db.select().from(decisions).where(and(eq(decisions.orgId, ctx.org.id), eq(decisions.status, "proposed"))),
  ]);
  const today = asOfDate(ctx.org.settings);
  const through = reportedThrough(rows);
  const months = yearMonths(through ?? today.slice(0, 7));
  const pillarOf = (objectiveId: string) => plan.objectives.find((o) => o.id === objectiveId)?.pillarId ?? null;
  const inis: (BriefIni & { ownerId: string | null; tone: ReturnType<typeof initiativeTone> })[] = plan.initiatives.map((i) => ({
    id: i.id, name: i.name, ownerId: i.ownerId, pillarId: pillarOf(i.objectiveId), status: i.status, tone: initiativeTone(i.status), progress: i.progress, due: i.due,
    money: money(rows.filter((r) => r.initiativeId === i.id), through),
  }));
  const pillars = plan.pillars.map((p) => {
    const mine = inis.filter((i) => i.pillarId === p.id);
    const oIds = new Set(plan.objectives.filter((o) => o.pillarId === p.id).map((o) => o.id));
    const krs = plan.keyResults.filter((k) => oIds.has(k.objectiveId));
    return {
      id: p.id, name: p.name, ownerId: p.ownerId, status: plan.roll.pillar.get(p.id)?.status ?? "not_started",
      money: money(rows.filter((r) => mine.some((i) => i.id === r.initiativeId)), through),
      krProgress: krs.length ? Math.round(krs.reduce((a, k) => a + (plan.roll.kr.get(k.id) ?? krProgress(k)), 0) / krs.length) : 0,
    };
  });
  return {
    today, through, months, pillars, initiatives: inis,
    spend: byMonth(rows, months),
    decisions: decs.map((d) => ({ id: d.id, title: d.title, proposedBy: d.proposedBy, ownerId: d.ownerId, due: d.due, votes: d.votes, link: d.linkType && d.linkId ? `${d.linkType}:${d.linkId}` : null })),
    people: ppl.map((p) => ({ id: p.id, name: p.name, initials: p.initials, color: p.color })),
    canDecide: canEditStrategy(ctx.actor),
  };
}
export type BriefVM = Awaited<ReturnType<typeof briefVM>>;
