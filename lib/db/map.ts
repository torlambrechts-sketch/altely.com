import "server-only";
import { planScore, scoreTone, deepestUnit } from "@/lib/domain/mapLayout";
import { unitPeople } from "@/lib/domain/heatmap";
import { asc, count, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { dependencies, frameworkPacks, tasks, members, pillars, objectives, keyResults, initiatives, kpis, foundationItems } from "@/db/schema";
import type { FwPack, LevelCounts } from "@/lib/domain/frameworks";
import { planVM } from "./planView";
import { getCompanyFoundation } from "./strategy";
import { getUnits } from "./queries";
import { blockedObjectives, blockersOf, builderChecks, builderScore, type Dep } from "@/lib/domain/map";
import type { Ctx } from "./context";

/** Everything the Map pages need: the plan, tasks, dependencies and who/what blocks each objective. */
export async function mapVM(ctx: Ctx) {
  const [plan, deps, ts, units, mem] = await Promise.all([
    planVM(ctx), db.select().from(dependencies).where(eq(dependencies.orgId, ctx.org.id)),
    db.select({ id: tasks.id, name: tasks.name, ownerId: tasks.ownerId, status: tasks.status, due: tasks.due, initiativeId: tasks.initiativeId }).from(tasks).where(eq(tasks.orgId, ctx.org.id)),
    getUnits(ctx.org.id),
    db.select({ unitId: members.unitId, personId: members.personId }).from(members).where(eq(members.orgId, ctx.org.id)),
  ]);
  const d = deps as Dep[];
  // Map › Plans: each unit's plan (its own objectives; company objectives belong to the root), with score, at risk, % aligned and people.
  const root = units.find((u) => !u.parentId);
  const below = (id: string): string[] => [id, ...units.filter((u) => u.parentId === id).flatMap((u) => below(u.id))];
  // A department objective sits in its unit; a company objective sits in its owner's deepest unit (prototype mDeepUnit).
  const home = new Map(plan.objectives.map((o) => [o.id, o.unitId ?? deepestUnit(units, mem, o.ownerId) ?? root?.id ?? ""]));
  const objsOf = (ids: string[]) => plan.objectives.filter((o) => ids.includes(home.get(o.id)!));
  const plans = units.map((u) => {
    const deep = objsOf(below(u.id));
    const krs = plan.keyResults.filter((k) => deep.some((o) => o.id === k.objectiveId));
    const score = planScore(krs.map((k) => k.status));
    return {
      id: u.id, name: u.name, type: u.type, parentId: u.parentId, leadId: u.leadId,
      objectives: deep.length, atRisk: krs.filter((k) => k.status !== "on_track" && k.status !== "completed").length,
      aligned: deep.length ? Math.round((deep.filter((o) => home.get(o.id) === root?.id || o.supportsId || plan.objectives.some((x) => x.supportsId === o.id)).length / deep.length) * 100) : null,
      score, tone: scoreTone(score), people: [...unitPeople(units, mem, u.id)],
    };
  }).filter((p) => p.objectives > 0);
  const item = (type: string, id: string) => {
    if (type === "task") { const x = ts.find((t) => t.id === id); return x && { type, id, name: x.name, ownerId: x.ownerId }; }
    if (type === "initiative") { const x = plan.initiatives.find((i) => i.id === id); return x && { type, id, name: x.name, ownerId: x.ownerId }; }
    if (type === "key_result") { const x = plan.keyResults.find((k) => k.id === id); return x && { type, id, name: x.name, ownerId: x.ownerId }; }
    const x = plan.objectives.find((o) => o.id === id); return x && { type: "objective", id, name: x.name, ownerId: x.ownerId };
  };
  const blocked = [...blockedObjectives(d, plan.initiatives)].map(([objectiveId, list]) => ({
    objectiveId, name: plan.objectives.find((o) => o.id === objectiveId)?.name ?? "",
    blockers: list.map((b) => ({ via: item("initiative", b.initiativeId)!, blocker: item(b.blocker.type, b.blocker.id)!, kind: b.blocker.dep.kind, status: b.blocker.dep.status, note: (deps.find((x) => x.id === b.blocker.dep.id)?.note) ?? "" })),
  }));
  return {
    plan, tasks: ts, units: units.map((u) => ({ id: u.id, name: u.name, type: u.type, parentId: u.parentId })),
    deps: deps.map((x) => ({ id: x.id, from: item(x.fromType, x.fromId), to: item(x.toType, x.toId), kind: x.kind, status: x.status, note: x.note, blockers: blockersOf(d, x.toType, x.toId).length })),
    blocked, plans,
  };
}
export type MapVM = Awaited<ReturnType<typeof mapVM>>;

export async function builderVM(ctx: Ctx) {
  const [plan, f] = await Promise.all([planVM(ctx), getCompanyFoundation(ctx)]);
  const checks = builderChecks({
    vision: f?.vision ?? "", purpose: f?.purpose ?? "", ambitionCount: f?.items.filter((i) => i.section === "ambition").length ?? 0,
    pillars: plan.pillars, objectives: plan.objectives, keyResults: plan.keyResults, initiatives: plan.initiatives,
  });
  return { checks, score: builderScore(checks) };
}

export async function frameworksVM(ctx: Ctx) {
  const n = async (t: typeof pillars | typeof objectives | typeof keyResults | typeof initiatives | typeof tasks | typeof kpis) => (await db.select({ n: count() }).from(t).where(eq(t.orgId, ctx.org.id)))[0]?.n ?? 0;
  const [rows, ambition, pillar, obj, kr, ini, task, kpi] = await Promise.all([
    db.select().from(frameworkPacks).orderBy(asc(frameworkPacks.sort)),
    db.select({ section: foundationItems.section }).from(foundationItems).where(eq(foundationItems.orgId, ctx.org.id)).then((r) => r.filter((x) => x.section === "ambition").length),
    n(pillars), n(objectives), n(keyResults), n(initiatives), n(tasks), n(kpis),
  ]);
  const packs: FwPack[] = rows.map((p) => ({ key: p.key, name: p.name, tag: p.tag, description: p.description, levels: p.levels, hide: p.hide, grouping: p.grouping, cadence: p.cadence, rhythm: p.rhythm, extras: p.extras, bestFor: p.bestFor, foundation: p.foundation, afterApply: p.afterApply, summary: p.summary, unique: p.unique }));
  const counts: LevelCounts = { ambition, pillar, obj, kr, ini, task, kpi };
  return { packs, current: ctx.org.framework as string, counts, orgName: ctx.org.name };
}
