import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { userPrefs, dataSources, kpis, initiatives } from "@/db/schema";
import { executionVM } from "./execution";
import { weeklyDigest } from "@/lib/domain/digest";
import type { NotifyChannel } from "@/lib/domain/enums";
import type { Ctx } from "./context";

export type NotifyPrefs = { digest: boolean; channels: Record<NotifyChannel, boolean>; checkInReminder: boolean; actionReminder: boolean };
export const DEFAULT_NOTIFY: NotifyPrefs = { digest: false, channels: { email: true, slack: false, teams: false }, checkInReminder: true, actionReminder: true };

export async function getNotifyPrefs(ctx: Ctx): Promise<NotifyPrefs> {
  const [p] = await db.select().from(userPrefs).where(and(eq(userPrefs.orgId, ctx.org.id), eq(userPrefs.personId, ctx.me.id), eq(userPrefs.key, "notifications")));
  return { ...DEFAULT_NOTIFY, ...((p?.value as Partial<NotifyPrefs>) ?? {}) };
}

/** Notification settings and the preview of this week's digest. */
export async function notificationsVM(ctx: Ctx) {
  const [prefs, exec, inis] = await Promise.all([getNotifyPrefs(ctx), executionVM(ctx, null), db.select().from(initiatives).where(eq(initiatives.orgId, ctx.org.id))]);
  const digest = weeklyDigest(ctx.me.id, ctx.actor.isAdmin ? "all" : "mine", {
    krs: exec.krs.map((k) => ({ id: k.id, name: k.name, ownerId: k.ownerId, status: k.status, progress: k.progress, due: k.due })),
    initiatives: inis.map((i) => ({ id: i.id, name: i.name, ownerId: i.ownerId, status: i.status })),
    kpis: exec.kpis.map((k) => ({ id: k.id, name: k.name, ownerId: k.ownerId, status: k.status, value: k.value, target: k.target, unitLabel: k.unitLabel })),
  });
  return { prefs, digest, me: { name: ctx.me.name, email: ctx.me.email ?? "" } };
}

/** KPI data sources and which KPIs read from each. */
export async function dataSourcesVM(ctx: Ctx) {
  const [ds, ks] = await Promise.all([
    db.select().from(dataSources).where(eq(dataSources.orgId, ctx.org.id)).orderBy(asc(dataSources.name)),
    db.select().from(kpis).where(eq(kpis.orgId, ctx.org.id)),
  ]);
  return {
    sources: ds.map((s) => ({ id: s.id, name: s.name, type: s.type, detail: s.detail, status: s.status, sync: s.sync, lastSync: s.lastSync, error: s.error, kpis: ks.filter((k) => k.source.dataSource === s.id).length })),
    kpis: ks.map((k) => ({ id: k.id, name: k.name, sourceId: k.source.dataSource ?? null, field: [k.source.object, k.source.field].filter(Boolean).join(" · "), aggregate: k.source.aggregate ?? "" })),
  };
}
