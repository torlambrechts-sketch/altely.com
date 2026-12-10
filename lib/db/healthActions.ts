"use server";
import { and, eq, count } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { healthMetrics, healthCheckIns, people } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { getUnits } from "./queries";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { weekOf } from "@/lib/domain/okr";
import { thresholdError, canManageHealth, canCheckInHealth, MAX_METRICS } from "@/lib/domain/health";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
const Id = z.string().min(1).max(64);
const MetricInput = z.object({ title: z.string().trim().min(1).max(80), ownerId: Id.nullable(), better: z.enum(["above", "below"]), green: z.coerce.number().finite(), red: z.coerce.number().finite(), suffix: z.string().trim().max(8).default("") });

/** Add a health metric to a unit (up to 8): leads and admins. */
export async function addHealthMetric(slug: string, unitId: string, input: z.input<typeof MetricInput>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = MetricInput.safeParse(input);
  if (!v.success) return { ok: false, message: t(v.error.issues.some((i) => i.path[0] === "title") ? "health.err.title" : "health.err.number") };
  const bad = thresholdError(v.data); if (bad) return { ok: false, message: t(bad) };
  const units = await getUnits(ctx.org.id);
  if (!units.some((u) => u.id === unitId) || !canManageHealth(ctx.actor, unitId, units)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (v.data.ownerId && !(await db.select({ id: people.id }).from(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, v.data.ownerId))))[0]) return { ok: false, message: t("okrEdit.err.invalid") };
  const [n] = await db.select({ n: count() }).from(healthMetrics).where(and(eq(healthMetrics.orgId, ctx.org.id), eq(healthMetrics.unitId, unitId)));
  if ((n?.n ?? 0) >= MAX_METRICS) return { ok: false, message: t("health.err.max", { n: MAX_METRICS }) };
  const r = await writeWithEvents.insert(ctx, "healthMetrics", { ...v.data, unitId, sort: n?.n ?? 0 }, { section: "health", unitId });
  return { ok: true, message: t("health.toast.added", { title: v.data.title }), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

async function metric(ctx: Ctx, id: string) {
  const [m] = await db.select().from(healthMetrics).where(and(eq(healthMetrics.orgId, ctx.org.id), eq(healthMetrics.id, Id.parse(id))));
  return m ? { m, units: await getUnits(ctx.org.id) } : null;
}

/** This week's value of a metric (replaces an earlier one this week): its owner, leads and admins. */
export async function checkInHealth(slug: string, id: string, value: number): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const x = await metric(ctx, id);
  if (!x) return { ok: false, message: t("checkin.err.notFound") };
  if (ctx.actor.viewer || !canCheckInHealth(ctx.actor, x.m, x.units)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const v = z.coerce.number().finite().safeParse(value);
  if (!v.success) return { ok: false, message: t("health.err.number") };
  const week = weekOf(new Date());
  const [old] = await db.select().from(healthCheckIns).where(and(eq(healthCheckIns.metricId, x.m.id), eq(healthCheckIns.week, week)));
  const ops = old ? await writeWithEvents.update(ctx, "healthCheckIns", old.id, { value: v.data, authorId: ctx.me.id }, { section: "health", unitId: x.m.unitId })
    : (await writeWithEvents.insert(ctx, "healthCheckIns", { metricId: x.m.id, week, value: v.data, authorId: ctx.me.id }, { section: "health", unitId: x.m.unitId })).undo;
  return { ok: true, message: t("health.toast.checked", { title: x.m.title }), undo: signUndo({ kind: "ops", ops }) };
}

/** Remove a metric with its values: leads and admins; Undo brings it back. */
export async function deleteHealthMetric(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const x = await metric(ctx, id);
  if (!x) return { ok: false, message: t("checkin.err.notFound") };
  if (!canManageHealth(ctx.actor, x.m.unitId, x.units)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const rows = await db.select().from(healthCheckIns).where(eq(healthCheckIns.metricId, x.m.id));
  const ops = await writeWithEvents.remove(ctx, "healthMetrics", x.m.id, [{ table: "healthCheckIns", rows }], { section: "health", unitId: x.m.unitId });
  return { ok: true, message: t("health.toast.deleted", { title: x.m.title }), undo: signUndo({ kind: "ops", ops }) };
}
