import "server-only";
import { and, eq, gte, isNotNull, lt, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { objectives, keyResults, initiatives } from "@/db/schema";
import type { Ctx } from "./context";
import { logSystem } from "./writeWithEvents";
import { getUnits, getPeople } from "./queries";
import { TRASH_DAYS, daysLeft, canRestore } from "@/lib/domain/visibility";
import type { TrashRow } from "@/components/betelos/home/types";

const DAY = 86_400_000;

/**
 * Daily job (design rule 5, AC48): objectives, key results and initiatives deleted more than 30 days ago are deleted for good,
 * in every org. Each purge is logged with actor Altely (empty), source "job", and the item's title, unit and period.
 */
export async function purgeTrash(now = new Date()) {
  const cutoff = new Date(now.getTime() - TRASH_DAYS * DAY);
  const os = await db.select({ id: objectives.id, orgId: objectives.orgId, title: objectives.title, unitId: objectives.unitId, periodId: objectives.periodId }).from(objectives).where(lt(objectives.deletedAt, cutoff));
  const ks = await db.select({ id: keyResults.id, orgId: keyResults.orgId, title: keyResults.title, unitId: keyResults.unitId, objectiveId: keyResults.objectiveId }).from(keyResults).where(lt(keyResults.deletedAt, cutoff));
  const is = await db.select({ id: initiatives.id, orgId: initiatives.orgId, title: initiatives.title, unitId: initiatives.unitId }).from(initiatives).where(lt(initiatives.deletedAt, cutoff));
  const row = (entityType: string, x: { id: string; orgId: string; title: string; unitId: string }, before: Record<string, unknown>) =>
    ({ orgId: x.orgId, entityType, entityId: x.id, unitId: x.unitId, kind: "removed" as const, section: "trash", field: "purged", before: { title: x.title, unitId: x.unitId, ...before }, after: null, note: x.title });
  await logSystem([...os.map((o) => row("objective", o, { periodId: o.periodId })), ...ks.map((k) => row("key_result", k, { objectiveId: k.objectiveId })), ...is.map((i) => row("initiative", i, {}))]);
  if (os.length) await db.delete(objectives).where(inArray(objectives.id, os.map((o) => o.id)));
  if (ks.length) await db.delete(keyResults).where(inArray(keyResults.id, ks.map((k) => k.id)));
  if (is.length) await db.delete(initiatives).where(inArray(initiatives.id, is.map((i) => i.id)));
  return { purged: os.length + ks.length + is.length };
}

/** Execution › Trash: deleted objectives the viewer may restore, newest first (the daily job purges them after 30 days). */
export async function trashList(ctx: Ctx): Promise<TrashRow[]> {
  const now = new Date();
  const [rows, units, people] = await Promise.all([
    db.select().from(objectives).where(and(eq(objectives.orgId, ctx.org.id), isNotNull(objectives.deletedAt), gte(objectives.deletedAt, new Date(now.getTime() - TRASH_DAYS * DAY)))),
    getUnits(ctx.org.id), getPeople(ctx.org.id),
  ]);
  const mine = rows.filter((o) => canRestore(ctx.actor, o)).sort((a, b) => b.deletedAt!.getTime() - a.deletedAt!.getTime());
  const ks = mine.length ? await db.select({ objectiveId: keyResults.objectiveId }).from(keyResults).where(inArray(keyResults.objectiveId, mine.map((o) => o.id))) : [];
  const day = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  return mine.map((o) => {
    const owner = people.find((p) => p.id === o.ownerId);
    return { id: o.id, title: o.title, unitName: units.find((u) => u.id === o.unitId)?.name ?? "", owner: owner ? { id: owner.id, name: owner.name, initials: owner.initials, color: owner.color } : null,
      krs: ks.filter((k) => k.objectiveId === o.id).length, deletedLabel: day(o.deletedAt!), daysLeft: daysLeft(o.deletedAt!, now) };
  });
}
