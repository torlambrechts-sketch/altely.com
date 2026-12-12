import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { objectives, krContributors, checkIns, helpRequests, tasks, changeRequests } from "@/db/schema";
import type { Ctx } from "./context";
import type { UndoOp } from "./writeWithEvents";

/** Objectives that support these key results: their link is cleared with the key result, so Undo restores it. */
export async function supportLinks(ctx: Ctx, krIds: string[]): Promise<UndoOp[]> {
  if (!krIds.length) return [];
  const rows = await db.select({ id: objectives.id, supportsKrId: objectives.supportsKrId }).from(objectives).where(and(eq(objectives.orgId, ctx.org.id), inArray(objectives.supportsKrId, krIds)));
  return rows.map((r) => ({ op: "update" as const, table: "objectives" as const, id: r.id, values: { supportsKrId: r.supportsKrId } }));
}

/** What goes with a key result when it is deleted (contributors, check-ins, tasks, help requests), for Undo. */
export async function krChildren(ctx: Ctx, krIds: string[]) {
  if (!krIds.length) return [];
  const org = ctx.org.id;
  const [cs, cis, ts, hs, crs] = await Promise.all([
    db.select().from(krContributors).where(and(eq(krContributors.orgId, org), inArray(krContributors.keyResultId, krIds))),
    db.select().from(checkIns).where(and(eq(checkIns.orgId, org), inArray(checkIns.keyResultId, krIds))),
    db.select().from(tasks).where(and(eq(tasks.orgId, org), inArray(tasks.keyResultId, krIds))),
    db.select().from(helpRequests).where(and(eq(helpRequests.orgId, org), inArray(helpRequests.keyResultId, krIds))),
    db.select().from(changeRequests).where(and(eq(changeRequests.orgId, org), inArray(changeRequests.keyResultId, krIds))),
  ]);
  return [{ table: "krContributors" as const, rows: cs }, { table: "checkIns" as const, rows: cis }, { table: "tasks" as const, rows: ts }, { table: "helpRequests" as const, rows: hs }, { table: "changeRequests" as const, rows: crs }];
}
