import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { checkIns, kpis } from "@/db/schema";
import { planVM } from "./planView";
import { kpiStatus } from "@/lib/domain/progress";
import type { Ctx } from "./context";

/** Key results in scope with their latest check-in, for Check-ins and Health. */
export async function executionVM(ctx: Ctx, deptId: string | null) {
  const [plan, cks, ks] = await Promise.all([
    planVM(ctx, deptId),
    db.select().from(checkIns).where(eq(checkIns.orgId, ctx.org.id)).orderBy(desc(checkIns.createdAt)),
    db.select().from(kpis).where(eq(kpis.orgId, ctx.org.id)),
  ]);
  const objIds = new Set(plan.objectives.map((o) => o.id));
  const last = (type: string, id: string) => cks.find((c) => c.targetType === type && c.targetId === id);
  const krs = plan.keyResults.map((k) => {
    const c = last("key_result", k.id) ?? last("objective", k.objectiveId);
    return { ...k, objective: plan.objectives.find((o) => o.id === k.objectiveId)?.name ?? "", progress: plan.progress.kr[k.id] ?? 0,
      lastAt: c?.createdAt.getTime() ?? null, lastNote: c?.note ?? "", lastBy: c?.authorId ?? null, due: !c || Date.now() - c.createdAt.getTime() > 7 * 86_400_000 };
  });
  const kpiRows = ks.filter((k) => !deptId || (k.objectiveId && objIds.has(k.objectiveId))).map((k) => ({ id: k.id, name: k.name, unitLabel: k.unitLabel, baseline: k.baseline, value: k.value, target: k.target, direction: k.direction, ownerId: k.ownerId, frequency: k.frequency, status: kpiStatus(k), objective: plan.objectives.find((o) => o.id === k.objectiveId)?.name ?? "" }));
  return { plan, krs, kpis: kpiRows };
}
export type ExecutionVM = Awaited<ReturnType<typeof executionVM>>;

