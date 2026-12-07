import "server-only";
import { and, eq, desc } from "drizzle-orm";
import { db } from "@/db/client";
import { checkIns, events } from "@/db/schema";
import { planVM } from "./planView";
import { asOfDate } from "@/lib/domain/heatmap";
import { ckInfo, weekFlow, dueFriday, weekStart, type CkItem, type CkEntry, type CkSlip } from "@/lib/domain/checkins";
import { checkInsPerWeek } from "@/lib/domain/overview";
import type { Status } from "@/lib/domain/enums";
import type { Ctx } from "./context";

/** Strategy › Check-ins (prototype vCheckins): objectives and initiatives grouped by pillar, what needs attention, and what changed this week. */
export async function checkInsVM(ctx: Ctx, deptId: string | null) {
  const today = asOfDate(ctx.org.settings);
  const [plan, cks, evs] = await Promise.all([
    planVM(ctx, deptId),
    db.select().from(checkIns).where(eq(checkIns.orgId, ctx.org.id)).orderBy(desc(checkIns.createdAt)),
    db.select().from(events).where(and(eq(events.orgId, ctx.org.id), eq(events.field, "due"))),
  ]);
  const items: CkItem[] = [];
  const pillars = [...plan.pillars].sort((a, b) => a.sort - b.sort);
  for (const p of pillars) for (const o of plan.objectives.filter((x) => x.pillarId === p.id)) {
    const r = plan.progress.obj[o.id]!;
    items.push({ key: `objective:${o.id}`, type: "objective", id: o.id, name: o.name, parent: p.name, pillarId: p.id, ownerId: o.ownerId, status: r.status, progress: r.progress, start: null, due: o.due });
    for (const i of plan.initiatives.filter((x) => x.objectiveId === o.id))
      items.push({ key: `initiative:${i.id}`, type: "initiative", id: i.id, name: i.name, parent: o.name, pillarId: p.id, ownerId: i.ownerId, status: i.status === "not_started" ? "not_started" : plan.progress.ini[i.id]!, progress: i.progress, start: i.start, due: i.due });
  }
  const keys = new Set(items.map((x) => x.key));
  const log: CkEntry[] = cks.filter((c) => keys.has(`${c.targetType}:${c.targetId}`)).map((c) => ({ key: `${c.targetType}:${c.targetId}`, at: c.week, by: c.authorId, status: c.status, prev: c.prevStatus, confidence: c.confidence, note: c.note, next: c.next }));
  const slips: CkSlip[] = evs.filter((e) => keys.has(`${e.entityType}:${e.entityId}`) && typeof e.before === "string" && typeof e.after === "string" && (e.after as string) > (e.before as string))
    .map((e) => ({ key: `${e.entityType}:${e.entityId}`, at: e.createdAt.toISOString().slice(0, 10), before: e.before as string, after: e.after as string }));
  const rows = items.map((it) => ({ ...it, info: ckInfo(it, log, today) }));
  const flow = weekFlow(log, slips, today);
  const owners = [...new Set(rows.map((r) => r.ownerId).filter(Boolean) as string[])].map((o) => {
    const mine = rows.filter((r) => r.ownerId === o && (r.info.att || r.info.doneWk));
    return { id: o, done: mine.filter((r) => r.info.doneWk).length, n: mine.length };
  }).filter((x) => x.n);
  return {
    today, due: dueFriday(today), weekStart: weekStart(today), rows, flow, owners,
    pillars: pillars.map((p) => ({ id: p.id, name: p.name, ownerId: p.ownerId, status: plan.progress.pillar[p.id]!.status as Status, progress: plan.progress.pillar[p.id]!.progress })),
    weekly: checkInsPerWeek(log.map((c) => ({ at: c.at, status: c.status })), today).map((w, i) => ({ index: i + 1, on: w.on, risk: w.risk, off: w.off })),
    krs: plan.keyResults.map((k) => ({ id: k.id, objectiveId: k.objectiveId, name: k.name, current: k.current, target: k.target, unitLabel: k.unitLabel })),
    names: Object.fromEntries(items.map((x) => [x.key, x.name])),
    people: plan.people,
  };
}
export type CheckInsVM = Awaited<ReturnType<typeof checkInsVM>>;
