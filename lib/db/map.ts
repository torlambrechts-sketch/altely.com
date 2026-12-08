import "server-only";
import { planScore, scoreTone, deepestUnit } from "@/lib/domain/mapLayout";
import { unitPeople } from "@/lib/domain/heatmap";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { dependencies, frameworkPacks, tasks, members, kpis, initiatives, keyResults } from "@/db/schema";
import { kpiStatus } from "@/lib/domain/progress";
import { asOfDate } from "@/lib/domain/heatmap";
import { initiativeKrs, laneOf } from "@/lib/domain/mapViews";
import { planVM } from "./planView";
import { getCompanyFoundation } from "./strategy";
import { getUnits } from "./queries";
import { blockedObjectives, blockersOf, builderChecks, builderScore, type Dep } from "@/lib/domain/map";
import type { Ctx } from "./context";

/** Everything the Map pages need: the plan, tasks, dependencies and who/what blocks each objective. */
export async function mapVM(ctx: Ctx) {
  const [plan, deps, ts, units, mem, ks, iniKr, krLead] = await Promise.all([
    planVM(ctx), db.select().from(dependencies).where(eq(dependencies.orgId, ctx.org.id)),
    db.select({ id: tasks.id, name: tasks.name, ownerId: tasks.ownerId, status: tasks.status, due: tasks.due, initiativeId: tasks.initiativeId }).from(tasks).where(eq(tasks.orgId, ctx.org.id)),
    getUnits(ctx.org.id),
    db.select({ unitId: members.unitId, personId: members.personId }).from(members).where(eq(members.orgId, ctx.org.id)),
    db.select().from(kpis).where(eq(kpis.orgId, ctx.org.id)),
    db.select({ id: initiatives.id, krId: initiatives.keyResultId }).from(initiatives).where(eq(initiatives.orgId, ctx.org.id)),
    db.select({ id: keyResults.id, leadId: keyResults.leadId }).from(keyResults).where(eq(keyResults.orgId, ctx.org.id)),
  ]);
  const d = (deps as Dep[]).filter((x) => x.fromType !== "objective");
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
    today: asOfDate(ctx.org.settings),
    plan, tasks: ts, units: units.map((u) => ({ id: u.id, name: u.name, type: u.type, parentId: u.parentId, leadId: u.leadId })),
    /** The unit whose plan each objective sits in (prototype mDeepUnit of its owner). */
    home: Object.fromEntries(home),
    /** Contributions lane of each objective: its unit's department, else its owner's (prototype mUnitOf). */
    lane: Object.fromEntries(plan.objectives.map((o) => [o.id, o.unitId ? laneOf(units, mem, units.find((u) => u.id === o.unitId)?.leadId ?? null) : laneOf(units, mem, o.ownerId)])),
    kpis: ks.map((k) => ({ id: k.id, name: k.name, objectiveId: k.objectiveId, ownerId: k.ownerId, value: k.value, target: k.target, unitLabel: k.unitLabel, status: kpiStatus(k) })),
    iniKr: initiativeKrs(plan.initiatives, plan.keyResults, Object.fromEntries(iniKr.filter((x) => x.krId).map((x) => [x.id, x.krId!]))),
    krLead: Object.fromEntries(krLead.filter((x) => x.leadId).map((x) => [x.id, x.leadId!])),
    deps: deps.filter((x) => x.fromType !== "objective").map((x) => ({ id: x.id, from: item(x.fromType, x.fromId), to: item(x.toType, x.toId), kind: x.kind as Dep["kind"], status: x.status, note: x.note, blockers: blockersOf(d, x.toType, x.toId).length })),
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
  const packs = await db.select().from(frameworkPacks).orderBy(asc(frameworkPacks.sort));
  return { packs, current: ctx.org.framework };
}
