import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { kpis, foundationItems, foundations } from "@/db/schema";
import { getPlan, getCompanyFoundation } from "./strategy";
import { getUnits, getPeople } from "./queries";
import { getAllFoundations } from "./department";
import { kpiStatus } from "@/lib/domain/progress";
import { unitStrategyState } from "@/lib/domain/orgStrategy";
import type { Ctx } from "./context";

/**
 * Strategy › Organization and My strategy (mockup "Organization & My strategy"): the company strategy (vision, pillars,
 * company objectives) and every unit's strategy beneath it — its status, purpose and objectives with what each supports.
 */
export async function orgStrategyVM(ctx: Ctx) {
  const [plan, company, units, ppl, fs, ks] = await Promise.all([getPlan(ctx), getCompanyFoundation(ctx), getUnits(ctx.org.id), getPeople(ctx.org.id), getAllFoundations(ctx), db.select().from(kpis).where(eq(kpis.orgId, ctx.org.id)).orderBy(asc(kpis.name))]);
  const P = plan.roll;
  const objOf = (o: (typeof plan.objectives)[number]) => ({
    id: o.id, name: o.name, ownerId: o.ownerId, pillarId: o.pillarId, supportsId: o.supportsId, runTheBusiness: o.runTheBusiness,
    status: P.obj.get(o.id)?.status ?? "not_started", progress: P.obj.get(o.id)?.progress ?? 0,
    krs: plan.keyResults.filter((k) => k.objectiveId === o.id).map((k) => ({ id: k.id, name: k.name, baseline: k.baseline, current: k.current, target: k.target, unitLabel: k.unitLabel, status: k.status })),
  });
  const root = units.find((u) => !u.parentId);
  // "We will not" on a unit's one page: its Where-we-play item "Not for us".
  const notFor = await db.select({ unitId: foundations.unitId, text: foundationItems.text }).from(foundationItems).innerJoin(foundations, eq(foundations.id, foundationItems.foundationId))
    .where(and(eq(foundations.orgId, ctx.org.id), eq(foundationItems.key, "Not for us")));
  return {
    me: ctx.me.id, leadOf: ctx.actor.leadOf, isAdmin: ctx.actor.isAdmin,
    company: { name: ctx.org.name, vision: company?.vision ?? "", status: company?.status ?? "none", version: company?.version ?? 1, rootId: root?.id ?? null, leadId: root?.leadId ?? null },
    pillars: plan.pillars.map((p) => ({ id: p.id, name: p.name, status: P.pillar.get(p.id)?.status ?? "not_started", progress: P.pillar.get(p.id)?.progress ?? 0 })),
    companyObjectives: plan.objectives.filter((o) => !o.unitId).map(objOf),
    units: units.filter((u) => u.parentId).map((u) => {
      const f = fs.find((x) => x.unitId === u.id);
      return { id: u.id, name: u.name, type: u.type, parentId: u.parentId, leadId: u.leadId, headcount: u.headcount, country: u.country,
        state: unitStrategyState(f?.status ?? null), version: f?.version ?? 0, purpose: f?.charter ?? "", notFor: notFor.find((x) => x.unitId === u.id)?.text ?? "",
        approverId: f?.approverId ?? null,
        objectives: plan.objectives.filter((o) => o.unitId === u.id).map(objOf) };
    }),
    kpis: ks.map((k) => ({ id: k.id, name: k.name, ownerId: k.ownerId, value: k.value, target: k.target, unitLabel: k.unitLabel, status: kpiStatus(k) })),
    people: Object.fromEntries(ppl.map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color, title: p.title }])),
  };
}
export type OrgStrategyVM = Awaited<ReturnType<typeof orgStrategyVM>>;
