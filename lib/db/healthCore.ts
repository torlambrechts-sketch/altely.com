import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { healthMetrics, healthCheckIns } from "@/db/schema";
import type { Ctx } from "./context";
import { getUnits } from "./queries";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { weekOf } from "@/lib/domain/okr";
import { canCheckInHealth } from "@/lib/domain/health";

const num = (n: number, suffix: string) => `${Number.isInteger(n) ? n : Math.round(n * 100) / 100}${suffix}`;

/** This week's value of a health metric (replaces an earlier one this week). Null when not allowed or not found. */
export async function healthWith(ctx: Ctx, id: string, value: number): Promise<{ ops: UndoOp[]; title: string } | null> {
  const [m] = await db.select().from(healthMetrics).where(and(eq(healthMetrics.orgId, ctx.org.id), eq(healthMetrics.id, id)));
  if (!m || ctx.actor.viewer || !canCheckInHealth(ctx.actor, m, await getUnits(ctx.org.id)) || !Number.isFinite(value)) return null;
  const week = weekOf(new Date());
  const [old] = await db.select().from(healthCheckIns).where(and(eq(healthCheckIns.metricId, m.id), eq(healthCheckIns.week, week)));
  const ops = old ? await writeWithEvents.update(ctx, "healthCheckIns", old.id, { value, authorId: ctx.me.id }, { section: "health", unitId: m.unitId })
    : (await writeWithEvents.insert(ctx, "healthCheckIns", { metricId: m.id, week, value, authorId: ctx.me.id }, { section: "health", unitId: m.unitId })).undo;
  return { ops, title: m.title };
}

/** F16: health metrics I own that have no value this week — checked in on the same Friday form (P4). */
export async function myHealthDue(ctx: Ctx): Promise<{ id: string; title: string; last: string | null }[]> {
  const ms = await db.select().from(healthMetrics).where(and(eq(healthMetrics.orgId, ctx.org.id), eq(healthMetrics.ownerId, ctx.me.id)));
  if (!ms.length || ctx.actor.viewer) return [];
  const cis = await db.select().from(healthCheckIns).where(inArray(healthCheckIns.metricId, ms.map((m) => m.id)));
  const week = weekOf(new Date());
  return ms.filter((m) => !cis.some((c) => c.metricId === m.id && c.week === week)).map((m) => {
    const last = cis.filter((c) => c.metricId === m.id).sort((a, b) => b.week.localeCompare(a.week))[0];
    return { id: m.id, title: m.title, last: last ? num(last.value, m.suffix) : null };
  });
}
