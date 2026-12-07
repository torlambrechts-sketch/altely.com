import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { tasks } from "@/db/schema";
import { getPlan } from "./strategy";
import { getPeople, getUnits } from "./queries";
import { initiativeTone, rollup } from "@/lib/domain/progress";
import type { Ctx } from "./context";
import type { PlanVM } from "@/components/betelos/plan/types";

/** Plan data shaped for the client (Maps → records, people by id). */
export async function planVM(ctx: Ctx, deptId: string | null = null): Promise<PlanVM> {
  const [full, people, units, ts] = await Promise.all([getPlan(ctx), getPeople(ctx.org.id), getUnits(ctx.org.id), db.select({ id: tasks.id, name: tasks.name, initiativeId: tasks.initiativeId, ownerId: tasks.ownerId, status: tasks.status, due: tasks.due }).from(tasks).where(eq(tasks.orgId, ctx.org.id))]);
  const plan = deptId ? scopeToDepartment(full, deptId) : full;
  const rec = <V,>(m: Map<string, V>) => Object.fromEntries(m);
  return {
    pillars: plan.pillars.map(({ id, name, description, ownerId, sort }) => ({ id, name, description, ownerId, sort })),
    objectives: plan.objectives.map(({ id, name, ownerId, pillarId, unitId, supportsId, runTheBusiness, due }) => ({ id, name, ownerId, pillarId, unitId, supportsId, runTheBusiness, due })),
    keyResults: plan.keyResults.map(({ id, objectiveId, name, ownerId, baseline, current, target, unitLabel, status }) => ({ id, objectiveId, name, ownerId, baseline, current, target, unitLabel, status })),
    initiatives: plan.initiatives.map(({ id, objectiveId, name, ownerId, status, progress, start, due, overrideReason }) => ({ id, objectiveId, name, ownerId, status, progress, start, due, overrideReason })),
    progress: { kr: rec(plan.roll.kr), obj: rec(plan.roll.obj), pillar: rec(plan.roll.pillar), plan: plan.roll.plan, ini: Object.fromEntries(plan.initiatives.map((i) => [i.id, initiativeTone(i.status)])) },
    tasks: ts.filter((x) => x.initiativeId && plan.initiatives.some((i) => i.id === x.initiativeId)),
    version: plan.version,
    people: Object.fromEntries(people.map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color }])),
    units: Object.fromEntries(units.map((u) => [u.id, u.name])),
  };
}

/** Under a department: its own objectives plus the company objectives they support (handover §6, unit switch). */
function scopeToDepartment(plan: Awaited<ReturnType<typeof getPlan>>, deptId: string) {
  const own = plan.objectives.filter((o) => o.unitId === deptId);
  const supported = new Set(own.map((o) => o.supportsId).filter(Boolean) as string[]);
  const objectives = plan.objectives.filter((o) => o.unitId === deptId || (!o.unitId && supported.has(o.id)));
  const ids = new Set(objectives.map((o) => o.id));
  const scoped = { ...plan, objectives, keyResults: plan.keyResults.filter((k) => ids.has(k.objectiveId)), initiatives: plan.initiatives.filter((i) => ids.has(i.objectiveId)) };
  return { ...scoped, roll: rollup(scoped) };
}
