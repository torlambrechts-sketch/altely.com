"use server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { notifications, userPrefs } from "@/db/schema";
import { getCtx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { MUTE_KEY, TZ_KEY } from "./notify";
import { isTimeZone } from "@/lib/domain/cycle";
import { MUTABLE } from "@/lib/domain/notify";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

/** Mark one notification read (opening it). Own notifications only; no toast. */
export async function markRead(slug: string, id: string): Promise<void> {
  const ctx = await getCtx(slug);
  await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.orgId, ctx.org.id), eq(notifications.personId, ctx.me.id), eq(notifications.id, id), isNull(notifications.readAt)));
}

/** Mark all my unread notifications read. Undo marks them unread again. */
export async function markAllRead(slug: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const rows = await db.select({ id: notifications.id }).from(notifications).where(and(eq(notifications.orgId, ctx.org.id), eq(notifications.personId, ctx.me.id), isNull(notifications.readAt)));
  const ops: UndoOp[] = [];
  for (const r of rows) ops.push(...(await writeWithEvents.update(ctx, "notifications", r.id, { readAt: new Date() }, { section: "inbox" })));
  return { ok: true, message: t("inbox.toast.allRead", { n: rows.length }), undo: signUndo({ kind: "ops", ops }) };
}

/** Which triggers I mute. Asks to me cannot be muted. Undo restores the earlier list. */
export async function setMuted(slug: string, kinds: string[]): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string) => ctx.t[k] ?? k;
  const v = z.array(z.enum(MUTABLE as [string, ...string[]])).max(20).safeParse(kinds);
  if (!v.success) return { ok: false, message: t("err.invalid") };
  const [before] = await db.select().from(userPrefs).where(and(eq(userPrefs.orgId, ctx.org.id), eq(userPrefs.personId, ctx.me.id), eq(userPrefs.key, MUTE_KEY)));
  const value = [...new Set(v.data)];
  await db.insert(userPrefs).values({ orgId: ctx.org.id, personId: ctx.me.id, key: MUTE_KEY, value })
    .onConflictDoUpdate({ target: [userPrefs.orgId, userPrefs.personId, userPrefs.key], set: { value, updatedAt: new Date() } });
  return { ok: true, message: t("inbox.toast.muted"), undo: signUndo({ kind: "pref", key: MUTE_KEY, value: before?.value ?? [] }) };
}

/** My own time zone for reminders and digests ("" = the organisation's). Undo restores the earlier one. */
export async function setTimeZone(slug: string, zone: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string) => ctx.t[k] ?? k;
  const v = z.union([z.string().refine(isTimeZone), z.literal("")]).safeParse(zone);
  if (!v.success) return { ok: false, message: t("err.invalid") };
  const [before] = await db.select().from(userPrefs).where(and(eq(userPrefs.orgId, ctx.org.id), eq(userPrefs.personId, ctx.me.id), eq(userPrefs.key, TZ_KEY)));
  await db.insert(userPrefs).values({ orgId: ctx.org.id, personId: ctx.me.id, key: TZ_KEY, value: v.data })
    .onConflictDoUpdate({ target: [userPrefs.orgId, userPrefs.personId, userPrefs.key], set: { value: v.data, updatedAt: new Date() } });
  return { ok: true, message: t("inbox.toast.timeZone"), undo: signUndo({ kind: "pref", key: TZ_KEY, value: before?.value ?? "" }) };
}
