"use server";
import { signUndo } from "./undoToken";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { userPrefs, dataSources, kpis } from "@/db/schema";
import { getCtx } from "./context";
import { writeWithEvents } from "./writeWithEvents";
import { getNotifyPrefs } from "./notifications";
import { canManageOrg } from "@/lib/domain/permissions";
import { DATA_SOURCE_TYPES } from "@/lib/domain/enums";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const Prefs = z.object({ digest: z.boolean(), channels: z.object({ email: z.boolean(), slack: z.boolean(), teams: z.boolean() }), checkInReminder: z.boolean(), actionReminder: z.boolean() });

/** Save my notification settings (undo restores the previous ones). */
export async function saveNotifyPrefs(slug: string, input: z.input<typeof Prefs>): Promise<Result> {
  const ctx = await getCtx(slug);
  const v = Prefs.safeParse(input);
  if (!v.success) return { ok: false, message: ctx.t["err.invalid"] ?? "" };
  const before = await getNotifyPrefs(ctx);
  await db.insert(userPrefs).values({ orgId: ctx.org.id, personId: ctx.me.id, key: "notifications", value: v.data })
    .onConflictDoUpdate({ target: [userPrefs.orgId, userPrefs.personId, userPrefs.key], set: { value: v.data, updatedAt: new Date() } });
  return { ok: true, message: ctx.t["ntf.toast.saved"] ?? "", undo: signUndo({ kind: "pref", key: "notifications", value: before }) };
}

const Source = z.object({ name: z.string().trim().min(1), type: z.enum(DATA_SOURCE_TYPES), detail: z.string().trim().default("") });
export async function addDataSource(slug: string, input: z.input<typeof Source>): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!canManageOrg(ctx.actor)) return { ok: false, message: ctx.t["err.notAllowed"] ?? "" };
  const v = Source.safeParse(input);
  if (!v.success) return { ok: false, message: ctx.t["err.nameRequired"] ?? "" };
  const { undo } = await writeWithEvents.insert(ctx, "dataSources", { ...v.data, status: "connected" }, { section: "data_sources" });
  return { ok: true, message: fill(ctx.t["plan.toast.added"] ?? "", { name: v.data.name }), undo: signUndo({ kind: "ops", ops: undo }) };
}
export async function reconnectDataSource(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!canManageOrg(ctx.actor)) return { ok: false, message: ctx.t["err.notAllowed"] ?? "" };
  const [s] = await db.select().from(dataSources).where(and(eq(dataSources.orgId, ctx.org.id), eq(dataSources.id, id)));
  if (!s) return { ok: false, message: ctx.t["err.invalid"] ?? "" };
  const ops = await writeWithEvents.update(ctx, "dataSources", id, { status: "connected", error: "", lastSync: ctx.t["ds.justNow"] ?? "" }, { section: "data_sources" });
  return { ok: true, message: fill(ctx.t["ds.toast.reconnected"] ?? "", { name: s.name }), undo: signUndo({ kind: "ops", ops }) };
}
export async function deleteDataSource(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const [s] = await db.select().from(dataSources).where(and(eq(dataSources.orgId, ctx.org.id), eq(dataSources.id, id)));
  if (!canManageOrg(ctx.actor) || !s) return { ok: false, message: ctx.t["err.notAllowed"] ?? "" };
  const ops = await writeWithEvents.remove(ctx, "dataSources", id, [], { section: "data_sources" });
  return { ok: true, message: fill(ctx.t["plan.toast.deleted"] ?? "", { name: s.name }), undo: signUndo({ kind: "ops", ops }) };
}
/** Point a KPI at a data source (or back to manual entry). */
export async function setKpiSource(slug: string, kpiId: string, sourceId: string | null): Promise<Result> {
  const ctx = await getCtx(slug);
  const [k] = await db.select().from(kpis).where(and(eq(kpis.orgId, ctx.org.id), eq(kpis.id, kpiId)));
  if (!canManageOrg(ctx.actor) || !k) return { ok: false, message: ctx.t["err.notAllowed"] ?? "" };
  const source = sourceId ? { ...k.source, dataSource: sourceId } : {};
  const ops = await writeWithEvents.update(ctx, "kpis", kpiId, { source }, { section: "data_sources" });
  return { ok: true, message: fill(ctx.t["plan.toast.saved"] ?? "", { name: k.name }), undo: signUndo({ kind: "ops", ops }) };
}
