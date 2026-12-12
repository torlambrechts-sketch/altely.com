import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { objectives, keyResults, periodSnapshots, type SnapshotItem } from "@/db/schema";

/** AC52: store the period's objectives and key results as they are now, as its "start" or "close" snapshot. Never edited afterwards. */
export async function takeSnapshot(orgId: string, periodId: string, kind: "start" | "close", by: string | null) {
  const objs = await db.select().from(objectives).where(and(eq(objectives.orgId, orgId), eq(objectives.periodId, periodId), isNull(objectives.deletedAt)));
  const krs = objs.length ? await db.select().from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, orgId), inArray(keyResults.objectiveId, objs.map((o) => o.id)))) : [];
  const items: SnapshotItem[] = objs.map((o) => ({
    objectiveId: o.id, title: o.title, unitId: o.unitId, ownerId: o.ownerId, approval: o.approval, kind: o.kind,
    krs: krs.filter((k) => k.objectiveId === o.id).map((k) => ({ id: k.id, title: k.title, ownerId: k.ownerId, target: k.target, startValue: k.startValue, weight: k.weight, direction: k.direction })),
  }));
  const [row] = await db.insert(periodSnapshots).values({ orgId, periodId, kind, items, createdBy: by }).returning({ id: periodSnapshots.id });
  // Undo of the step that took it removes it again.
  return { op: "delete" as const, table: "periodSnapshots" as const, id: row!.id };
}
