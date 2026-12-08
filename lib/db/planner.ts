import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { checkIns, dependencies, kpis, tasks, people, members } from "@/db/schema";
import { getPlan } from "./strategy";
import { orgStrategyVM } from "./orgStrategy";
import { asOfDate } from "@/lib/domain/heatmap";
import { initiativeTone } from "@/lib/domain/progress";
import type { Ctx } from "./context";

/**
 * Strategy › Planner (artifact "Strategy planner · purpose views", PV1–PV5): every objective of the company and its units with
 * key results, initiatives, tasks, KPIs, the links between strategies and the latest check-in of each item.
 */
export async function plannerVM(ctx: Ctx) {
  const [org, plan, ts, ks, links, cks, mem] = await Promise.all([
    orgStrategyVM(ctx), getPlan(ctx),
    db.select().from(tasks).where(eq(tasks.orgId, ctx.org.id)),
    db.select().from(kpis).where(eq(kpis.orgId, ctx.org.id)),
    db.select().from(dependencies).where(and(eq(dependencies.orgId, ctx.org.id), eq(dependencies.fromType, "objective"))),
    db.select({ c: checkIns, by: people.name }).from(checkIns).leftJoin(people, eq(people.id, checkIns.authorId)).where(eq(checkIns.orgId, ctx.org.id)).orderBy(desc(checkIns.createdAt)),
    db.select({ personId: members.personId, unitId: members.unitId, primary: members.isPrimary }).from(members).where(eq(members.orgId, ctx.org.id)),
  ]);
  // Each person's home unit (their primary membership), for placing tasks by department in the heat map.
  const homeUnit: Record<string, string> = {};
  for (const m of [...mem].sort((a, b) => Number(b.primary) - Number(a.primary))) if (!homeUnit[m.personId]) homeUnit[m.personId] = m.unitId;
  const R = plan.roll;
  const last = new Map<string, { at: string; by: string; next: string; note: string }>();
  for (const { c, by } of cks) { const k = `${c.targetType}:${c.targetId}`; if (!last.has(k)) last.set(k, { at: c.week, by: by ?? "", next: c.next, note: c.note }); }
  const iniIds = new Set(plan.initiatives.map((i) => i.id));
  return {
    today: asOfDate(ctx.org.settings), me: org.me, leadOf: org.leadOf, isAdmin: org.isAdmin,
    company: org.company, units: org.units.map((u) => ({ id: u.id, name: u.name, type: u.type, parentId: u.parentId, leadId: u.leadId, state: u.state })),
    pillars: org.pillars,
    objectives: plan.objectives.filter((o) => !o.runTheBusiness).map((o) => ({ id: o.id, name: o.name, ownerId: o.ownerId, unitId: o.unitId, pillarId: o.pillarId, supportsId: o.supportsId, due: o.due,
      status: R.obj.get(o.id)?.status ?? "not_started", progress: R.obj.get(o.id)?.progress ?? 0, last: last.get(`objective:${o.id}`) ?? null })),
    krs: plan.keyResults.map((k) => ({ id: k.id, objectiveId: k.objectiveId, name: k.name, ownerId: k.ownerId, baseline: k.baseline, current: k.current, target: k.target, unitLabel: k.unitLabel, status: k.status, progress: R.kr.get(k.id) ?? 0, last: last.get(`key_result:${k.id}`) ?? null })),
    initiatives: plan.initiatives.map((i) => ({ id: i.id, objectiveId: i.objectiveId, keyResultId: i.keyResultId, name: i.name, ownerId: i.ownerId, status: initiativeTone(i.status), raw: i.status, progress: i.progress, start: i.start, due: i.due, last: last.get(`initiative:${i.id}`) ?? null })),
    tasks: ts.filter((x) => x.initiativeId && iniIds.has(x.initiativeId)).map((x) => ({ id: x.id, initiativeId: x.initiativeId!, name: x.name, ownerId: x.ownerId, status: x.status, due: x.due })),
    kpis: ks.map((k) => ({ id: k.id, name: k.name, objectiveId: k.objectiveId, ownerId: k.ownerId, value: k.value, target: k.target, unitLabel: k.unitLabel })),
    links: links.map((l) => ({ id: l.id, fromId: l.fromId, toId: l.toId, kind: l.kind as "depends_on" | "delivered_with" | "shares_kpi" | "needs_input" | "conflicts", note: l.note, reviewOn: l.reviewOn })),
    people: Object.entries(org.people).map(([id, p]) => ({ id, ...p })),
    homeUnit,
  };
}
export type PlannerData = Awaited<ReturnType<typeof plannerVM>>;
