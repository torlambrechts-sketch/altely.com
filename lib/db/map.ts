import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { dependencies, frameworkPacks, tasks } from "@/db/schema";
import { planVM } from "./planView";
import { getCompanyFoundation } from "./strategy";
import { getUnits } from "./queries";
import { blockedObjectives, blockersOf, builderChecks, builderScore, type Dep } from "@/lib/domain/map";
import type { Ctx } from "./context";

/** Everything the Map pages need: the plan, tasks, dependencies and who/what blocks each objective. */
export async function mapVM(ctx: Ctx) {
  const [plan, deps, ts, units] = await Promise.all([
    planVM(ctx), db.select().from(dependencies).where(eq(dependencies.orgId, ctx.org.id)),
    db.select({ id: tasks.id, name: tasks.name, ownerId: tasks.ownerId, status: tasks.status, due: tasks.due, initiativeId: tasks.initiativeId }).from(tasks).where(eq(tasks.orgId, ctx.org.id)),
    getUnits(ctx.org.id),
  ]);
  const d = deps as Dep[];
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
    blocked,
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
