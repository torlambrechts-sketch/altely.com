import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { tasks, kpis, checkIns, members } from "@/db/schema";
import { getPlan } from "./strategy";
import { getPeople } from "./queries";
import { unitScope } from "./scope";
import { asOfDate, initiativeHeat, taskHeat, daysLate, initiativeCell, taskCell, kpiCell, kpiChange, kpiAttainment, heatColumns, unitPeople, sortTasks, sortKpis, openByDefault } from "@/lib/domain/heatmap";
import { kpiStatus } from "@/lib/domain/progress";
import type { Ctx } from "./context";

/** Plan › Heat map: every initiative, task and KPI against the units under the selected scope, with every cell's status computed here. */
export async function heatmapVM(ctx: Ctx, unitParam: string | undefined) {
  const today = asOfDate(ctx.org.settings);
  const [scope, plan, ts, ks, cks, mem, ppl] = await Promise.all([
    unitScope(ctx, unitParam), getPlan(ctx),
    db.select().from(tasks).where(eq(tasks.orgId, ctx.org.id)),
    db.select().from(kpis).where(eq(kpis.orgId, ctx.org.id)),
    db.select().from(checkIns).where(and(eq(checkIns.orgId, ctx.org.id), eq(checkIns.targetType, "initiative"))).orderBy(desc(checkIns.createdAt)),
    db.select({ unitId: members.unitId, personId: members.personId }).from(members).where(eq(members.orgId, ctx.org.id)).orderBy(asc(members.unitId)),
    getPeople(ctx.org.id),
  ]);
  const cols = heatColumns(scope.units, scope.isCompany ? null : scope.unit);
  const colPeople = cols.map((u) => unitPeople(scope.units, mem, u.id));
  const companyObjectives = plan.objectives.filter((o) => !o.unitId);
  const pillarOf = (objectiveId: string | null) => companyObjectives.find((o) => o.id === objectiveId)?.pillarId ?? null;

  const initiatives = plan.initiatives.filter((i) => pillarOf(i.objectiveId)).map((i) => {
    const ck = cks.find((c) => c.targetId === i.id);
    const heat = initiativeHeat(i, ck ? { status: ck.status, at: ck.createdAt.toISOString().slice(0, 10) } : null);
    const its = sortTasks(ts.filter((t) => t.initiativeId === i.id).map((t) => ({ ...t, heat: taskHeat(t, today) })));
    return {
      id: i.id, name: i.name, ownerId: i.ownerId, objectiveId: i.objectiveId, pillarId: pillarOf(i.objectiveId)!, progress: i.progress, heat, open: openByDefault(heat),
      checkIn: ck ? { note: ck.note, next: ck.next } : null,
      cells: colPeople.map((P) => initiativeCell({ ownerId: i.ownerId, heat }, its, P)),
      tasks: its.map((t) => ({
        id: t.id, name: t.name, ownerId: t.ownerId, heat: t.heat, due: t.due, done: t.status === "done", status: t.status,
        daysLate: t.heat === "late" && t.due ? daysLate(t.due, today) : 0,
        cells: colPeople.map((P) => taskCell({ ownerId: t.ownerId, heat: t.heat }, P)),
      })),
    };
  });

  const kpiRows = sortKpis(ks.map((k) => {
    const previous = k.history.length > 1 ? k.history[k.history.length - 2] ?? null : null;
    return {
      id: k.id, name: k.name, ownerId: k.ownerId, frequency: k.frequency, unitLabel: k.unitLabel, value: k.value, target: k.target,
      status: kpiStatus(k), attainment: kpiAttainment(k), change: kpiChange({ ...k, previous }),
      objectiveId: k.objectiveId, pillarId: pillarOf(k.objectiveId), drives: companyObjectives.find((o) => o.id === k.objectiveId)?.name ?? "",
      updated: k.updatedAt.toISOString().slice(0, 10),
      cells: colPeople.map((P) => kpiCell(k, P)),
    };
  }));

  return {
    today, scopeKind: scope.isCompany ? ("department" as const) : ("team" as const),
    columns: cols.map((u) => ({ id: u.id, name: u.name, leadId: u.leadId })),
    pillars: plan.pillars.map((p) => ({ id: p.id, name: p.name, progress: plan.roll.pillar.get(p.id)?.progress ?? 0 })),
    objectives: companyObjectives.filter((o) => !o.runTheBusiness).map((o) => ({ id: o.id, name: o.name, pillarId: o.pillarId })),
    initiatives, kpis: kpiRows,
    people: Object.fromEntries(ppl.map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color }])),
  };
}
export type HeatmapVM = Awaited<ReturnType<typeof heatmapVM>>;
