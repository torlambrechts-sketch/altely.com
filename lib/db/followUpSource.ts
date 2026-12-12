import "server-only";
// Follow-up lists after F19: actions are key result tasks, asks are help requests about key results (withdrawn ones drop out).
// This gives the Follow-up screens one list in their old shape until the new Follow-up lists (slice 63) take over.
import { and, eq, asc, isNotNull, ne } from "drizzle-orm";
import { db } from "@/db/client";
import { helpRequests, tasks } from "@/db/schema";

export type FollowUpItem = {
  id: string; orgId: string; createdAt: Date; createdBy: string | null; updatedAt: Date; keyResultId: string; kind: "action" | "ask"; text: string;
  ownerId: string | null; toUnitId: string | null; toPersonId: string | null; acceptedById: string | null; dueOn: string;
  status: "open" | "accepted" | "done" | "declined"; declineReason: string;
};

const day = (d: Date) => new Date(d).toISOString().slice(0, 10);

export async function followUpItems(org: string): Promise<FollowUpItem[]> {
  const [asks, ts] = await Promise.all([
    db.select().from(helpRequests).where(and(eq(helpRequests.orgId, org), isNotNull(helpRequests.keyResultId), ne(helpRequests.status, "withdrawn"))),
    db.select().from(tasks).where(and(eq(tasks.orgId, org), isNotNull(tasks.keyResultId))).orderBy(asc(tasks.sort)),
  ]);
  const a: FollowUpItem[] = asks.map((x) => ({
    id: x.id, orgId: x.orgId, createdAt: x.createdAt, createdBy: x.createdBy, updatedAt: x.updatedAt, keyResultId: x.keyResultId!, kind: "ask", text: x.text,
    ownerId: x.fromPersonId, toUnitId: x.toUnitId, toPersonId: x.toPersonId, acceptedById: x.acceptedById, dueOn: x.dueOn ?? day(x.createdAt),
    status: x.status as FollowUpItem["status"], declineReason: x.declineReason,
  }));
  const actions: FollowUpItem[] = ts.map((x) => ({
    id: x.id, orgId: x.orgId, createdAt: x.createdAt, createdBy: x.createdBy, updatedAt: x.updatedAt, keyResultId: x.keyResultId!, kind: "action", text: x.title,
    ownerId: x.ownerId, toUnitId: null, toPersonId: null, acceptedById: null, dueOn: x.dueOn ?? day(x.createdAt), status: x.status === "done" ? "done" : "open", declineReason: "",
  }));
  return [...a, ...actions].sort((p, q) => p.dueOn.localeCompare(q.dueOn));
}
