import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { kpis, tasks } from "@/db/schema";
import { getPlan, getCompanyFoundation } from "./strategy";
import { getPeople } from "./queries";
import { builderVM } from "./map";
import { canEditStrategy } from "@/lib/domain/permissions";
import { initiativeTone, kpiStatus } from "@/lib/domain/progress";
import { asOfDate } from "@/lib/domain/heatmap";
import type { Ctx } from "./context";

/**
 * Strategy › Builder views (artifact "Strategy plan", SB01–SB11): the company plan — pillars, objectives, key results,
 * initiatives, their tasks and linked KPIs — with roll-ups, for editing in place.
 */
export async function builderDataVM(ctx: Ctx) {
  const [plan, f, ppl, checks] = await Promise.all([getPlan(ctx), getCompanyFoundation(ctx), getPeople(ctx.org.id), builderVM(ctx)]);
  const R = plan.roll;
  const objs = plan.objectives.filter((o) => !o.unitId && !o.runTheBusiness);
  const oIds = objs.map((o) => o.id);
  const inis = plan.initiatives.filter((i) => oIds.includes(i.objectiveId));
  const [ts, ks] = await Promise.all([
    inis.length ? db.select().from(tasks).where(and(eq(tasks.orgId, ctx.org.id), inArray(tasks.initiativeId, inis.map((i) => i.id)))).orderBy(asc(tasks.createdAt)) : [],
    db.select().from(kpis).where(eq(kpis.orgId, ctx.org.id)).orderBy(asc(kpis.name)),
  ]);
  return {
    canEdit: canEditStrategy(ctx.actor), today: asOfDate(ctx.org.settings), vision: f?.vision ?? "",
    pillars: plan.pillars.map((p) => ({ id: p.id, name: p.name, description: p.description, ownerId: p.ownerId, progress: R.pillar.get(p.id)?.progress ?? 0, status: R.pillar.get(p.id)?.status ?? "not_started" })),
    objectives: objs.map((o) => ({ id: o.id, name: o.name, ownerId: o.ownerId, pillarId: o.pillarId, due: o.due, stage: o.stage ?? "live", progress: R.obj.get(o.id)?.progress ?? 0, status: R.obj.get(o.id)?.status ?? "not_started" })),
    krs: plan.keyResults.filter((k) => oIds.includes(k.objectiveId)).map((k) => ({ id: k.id, objectiveId: k.objectiveId, name: k.name, ownerId: k.ownerId, baseline: k.baseline, current: k.current, target: k.target, unitLabel: k.unitLabel, status: k.status, stage: k.stage ?? "live", progress: R.kr.get(k.id) ?? 0 })),
    initiatives: inis.map((i) => ({ id: i.id, objectiveId: i.objectiveId, keyResultId: i.keyResultId, name: i.name, ownerId: i.ownerId, status: initiativeTone(i.status), progress: i.progress, start: i.start, due: i.due, stage: i.stage ?? "live" })),
    tasks: ts.map((t) => ({ id: t.id, initiativeId: t.initiativeId!, name: t.name, ownerId: t.ownerId, status: t.status, due: t.due })),
    kpis: ks.map((k) => ({ id: k.id, objectiveId: k.objectiveId, name: k.name, ownerId: k.ownerId, value: k.value, target: k.target, unitLabel: k.unitLabel, frequency: k.frequency, status: kpiStatus(k) })),
    people: ppl.map((p) => ({ id: p.id, name: p.name, initials: p.initials, color: p.color })),
    checks: checks.checks, score: checks.score,
  };
}
export type BuilderData = Awaited<ReturnType<typeof builderDataVM>>;
