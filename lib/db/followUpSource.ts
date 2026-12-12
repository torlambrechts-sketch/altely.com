import "server-only";
// Follow-up after the task migration (F19, AC67): actions are key result tasks now; asks stay in follow_ups until help requests (slice 62)
// and the new Follow-up lists (slice 63) take over. This gives the Follow-up screens one list in the old shape.
import { and, eq, asc, isNotNull } from "drizzle-orm";
import { db } from "@/db/client";
import { followUps, tasks } from "@/db/schema";

export type FollowUpItem = typeof followUps.$inferSelect;

export async function followUpItems(org: string): Promise<FollowUpItem[]> {
  const [asks, ts] = await Promise.all([
    db.select().from(followUps).where(and(eq(followUps.orgId, org), eq(followUps.kind, "ask"))),
    db.select().from(tasks).where(and(eq(tasks.orgId, org), isNotNull(tasks.keyResultId))).orderBy(asc(tasks.sort)),
  ]);
  const actions: FollowUpItem[] = ts.map((x) => ({
    id: x.id, orgId: x.orgId, createdAt: x.createdAt, createdBy: x.createdBy, updatedAt: x.updatedAt, keyResultId: x.keyResultId!, kind: "action", text: x.title,
    ownerId: x.ownerId, toUnitId: null, dueOn: x.dueOn ?? new Date(x.createdAt).toISOString().slice(0, 10), status: x.status === "done" ? "done" : "open", declineReason: "",
  }));
  return [...asks, ...actions].sort((a, b) => a.dueOn.localeCompare(b.dueOn));
}
