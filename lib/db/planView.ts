import "server-only";
import { getPlan } from "./strategy";
import { getPeople, getUnits } from "./queries";
import { initiativeTone } from "@/lib/domain/progress";
import type { Ctx } from "./context";
import type { PlanVM } from "@/components/betelos/plan/types";

/** Plan data shaped for the client (Maps → records, people by id). */
export async function planVM(ctx: Ctx): Promise<PlanVM> {
  const [plan, people, units] = await Promise.all([getPlan(ctx), getPeople(ctx.org.id), getUnits(ctx.org.id)]);
  const rec = <V,>(m: Map<string, V>) => Object.fromEntries(m);
  return {
    pillars: plan.pillars.map(({ id, name, description, ownerId, sort }) => ({ id, name, description, ownerId, sort })),
    objectives: plan.objectives.map(({ id, name, ownerId, pillarId, unitId, supportsId, runTheBusiness, due }) => ({ id, name, ownerId, pillarId, unitId, supportsId, runTheBusiness, due })),
    keyResults: plan.keyResults.map(({ id, objectiveId, name, ownerId, baseline, current, target, unitLabel, status }) => ({ id, objectiveId, name, ownerId, baseline, current, target, unitLabel, status })),
    initiatives: plan.initiatives.map(({ id, objectiveId, name, ownerId, status, progress, due }) => ({ id, objectiveId, name, ownerId, status, progress, due })),
    progress: { kr: rec(plan.roll.kr), obj: rec(plan.roll.obj), pillar: rec(plan.roll.pillar), plan: plan.roll.plan, ini: Object.fromEntries(plan.initiatives.map((i) => [i.id, initiativeTone(i.status)])) },
    version: plan.version,
    people: Object.fromEntries(people.map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color }])),
    units: Object.fromEntries(units.map((u) => [u.id, u.name])),
  };
}
