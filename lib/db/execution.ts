import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { checkIns, kpis, decisions } from "@/db/schema";
import { planVM } from "./planView";
import { kpiStatus, krQuality } from "@/lib/domain/progress";
import { fiveAnswers } from "@/lib/domain/fiveAnswers";
import type { Ctx } from "./context";

/** Key results in scope with their latest check-in, for Check-ins and Health. */
export async function executionVM(ctx: Ctx, deptId: string | null) {
  const [plan, cks, ks, ds] = await Promise.all([
    planVM(ctx, deptId),
    db.select().from(checkIns).where(eq(checkIns.orgId, ctx.org.id)).orderBy(desc(checkIns.createdAt)),
    db.select().from(kpis).where(eq(kpis.orgId, ctx.org.id)),
    db.select().from(decisions).where(eq(decisions.orgId, ctx.org.id)).orderBy(desc(decisions.createdAt)),
  ]);
  const objIds = new Set(plan.objectives.map((o) => o.id));
  const last = (type: string, id: string) => cks.find((c) => c.targetType === type && c.targetId === id);
  const krs = plan.keyResults.map((k) => {
    const c = last("key_result", k.id) ?? last("objective", k.objectiveId);
    return { ...k, objective: plan.objectives.find((o) => o.id === k.objectiveId)?.name ?? "", progress: plan.progress.kr[k.id] ?? 0,
      lastAt: c?.createdAt.getTime() ?? null, lastNote: c?.note ?? "", lastBy: c?.authorId ?? null, due: !c || Date.now() - c.createdAt.getTime() > 7 * 86_400_000 };
  });
  const kpiRows = ks.filter((k) => !deptId || (k.objectiveId && objIds.has(k.objectiveId))).map((k) => ({ id: k.id, name: k.name, unitLabel: k.unitLabel, baseline: k.baseline, value: k.value, target: k.target, direction: k.direction, ownerId: k.ownerId, frequency: k.frequency, status: kpiStatus(k), objective: plan.objectives.find((o) => o.id === k.objectiveId)?.name ?? "" }));
  const krIds = new Set(plan.keyResults.map((k) => k.id)), iniIds = new Set(plan.initiatives.map((i) => i.id));
  const inScope = (type: string, id: string) => (type === "key_result" ? krIds.has(id) : type === "initiative" ? iniIds.has(id) : objIds.has(id));
  const name = (type: string, id: string) => (type === "key_result" ? plan.keyResults.find((k) => k.id === id)?.name : type === "initiative" ? plan.initiatives.find((i) => i.id === id)?.name : plan.objectives.find((o) => o.id === id)?.name) ?? "";
  const checkInRows = cks.filter((c) => !deptId || inScope(c.targetType, c.targetId)).slice(0, 60).map((c) => ({ id: c.id, at: c.createdAt.getTime(), authorId: c.authorId, status: c.status, targetType: c.targetType, target: name(c.targetType, c.targetId), note: c.note, next: c.next, confidence: c.confidence }));
  const quality = krs.map((k) => ({ id: k.id, name: k.name, objective: k.objective, ownerId: k.ownerId, issues: krQuality({ ownerId: k.ownerId, baseline: k.baseline, target: k.target, lastCheckIn: k.lastAt }) }));
  const five = fiveAnswers({ objectives: plan.objectives, keyResults: plan.keyResults, initiatives: plan.initiatives, kpis: kpiRows });
  const decisionRows = ds.filter((d) => !deptId || !d.linkId || inScope(d.linkType ?? "", d.linkId)).map((d) => ({ id: d.id, title: d.title, status: d.status, proposedBy: d.proposedBy, ownerId: d.ownerId, decidedAt: d.decidedAt, link: d.linkType && d.linkId ? name(d.linkType, d.linkId) : "", votes: d.votes }));
  return { plan, krs, kpis: kpiRows, checkIns: checkInRows, quality, focus: five.effort, decisions: decisionRows };
}
export type ExecutionVM = Awaited<ReturnType<typeof executionVM>>;

