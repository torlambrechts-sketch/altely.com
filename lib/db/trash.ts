import "server-only";
import { and, eq, isNotNull, lt, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { objectives, keyResults } from "@/db/schema";
import type { Ctx } from "./context";
import { logSystem } from "./writeWithEvents";
import { getUnits, getPeople } from "./queries";
import { TRASH_DAYS, daysLeft, canRestore } from "@/lib/domain/visibility";
import type { TrashRow } from "@/components/betelos/home/types";

const DAY = 86_400_000;

/** Execution › Trash: deleted objectives the viewer may restore, newest first. Items older than 30 days are purged first (AC16). */
export async function trashList(ctx: Ctx): Promise<TrashRow[]> {
  const now = new Date();
  const expired = and(eq(objectives.orgId, ctx.org.id), lt(objectives.deletedAt, new Date(now.getTime() - TRASH_DAYS * DAY)));
  const purge = await db.select({ id: objectives.id, title: objectives.title, unitId: objectives.unitId, periodId: objectives.periodId }).from(objectives).where(expired);
  if (purge.length) {
    // AC48: the purge is logged with actor Altely (empty), source "job", and the objective's title, unit and period.
    await logSystem(purge.map((o) => ({ orgId: ctx.org.id, entityType: "objective", entityId: o.id, unitId: o.unitId, kind: "removed" as const, section: "trash", field: "purged", before: { title: o.title, unitId: o.unitId, periodId: o.periodId }, after: null, note: o.title })));
    await db.delete(objectives).where(expired);
  }
  const [rows, units, people] = await Promise.all([
    db.select().from(objectives).where(and(eq(objectives.orgId, ctx.org.id), isNotNull(objectives.deletedAt))),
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
