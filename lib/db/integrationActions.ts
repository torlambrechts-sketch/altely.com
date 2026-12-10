"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { webhooks } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { dispatch, hashKey, newKey } from "./integrations";
import { canManageOrg } from "@/lib/domain/permissions";
import { WEBHOOK_KINDS, WEBHOOK_EVENTS, MAX_WEBHOOKS, webhookError } from "@/lib/domain/integrations";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
async function admin(slug: string) { const ctx = await getCtx(slug); return canManageOrg(ctx.actor) ? ctx : null; }
const HookInput = z.object({ kind: z.enum(WEBHOOK_KINDS), url: z.string().trim().max(500), events: z.array(z.enum(WEBHOOK_EVENTS)).max(WEBHOOK_EVENTS.length) });

/** Settings › Integrations: connect Slack, Teams or any URL. Admins only. */
export async function addWebhook(slug: string, input: z.input<typeof HookInput>): Promise<Result> {
  const ctx = await admin(slug); if (!ctx) return { ok: false, message: "Not allowed" };
  const t = tr(ctx);
  const v = HookInput.safeParse(input); if (!v.success) return { ok: false, message: t("integrations.err.url") };
  const err = webhookError(v.data.kind, v.data.url); if (err) return { ok: false, message: t(err) };
  if ((await db.select({ id: webhooks.id }).from(webhooks).where(eq(webhooks.orgId, ctx.org.id))).length >= MAX_WEBHOOKS) return { ok: false, message: t("integrations.err.max") };
  const r = await writeWithEvents.insert(ctx, "webhooks", v.data, { section: "settings" });
  return { ok: true, message: t("integrations.toast.added", { kind: t(`integrations.kind.${v.data.kind}`) }), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

export async function deleteWebhook(slug: string, id: string): Promise<Result> {
  const ctx = await admin(slug); if (!ctx) return { ok: false, message: "Not allowed" };
  const ops = await writeWithEvents.remove(ctx, "webhooks", id, [], { section: "settings" });
  return ops.length ? { ok: true, message: tr(ctx)("integrations.toast.removed"), undo: signUndo({ kind: "ops", ops }) } : { ok: false, message: "" };
}

/** Send a test message to one hook now. */
export async function testWebhook(slug: string, id: string): Promise<Result> {
  const ctx = await admin(slug); if (!ctx) return { ok: false, message: "Not allowed" };
  const [h] = await db.select().from(webhooks).where(and(eq(webhooks.orgId, ctx.org.id), eq(webhooks.id, id)));
  if (!h) return { ok: false, message: "" };
  await dispatch(ctx, "checkin.created", { keyResult: { id: "test", title: tr(ctx)("integrations.testKr") }, value: 1, status: "on_track", by: ctx.me.name, note: tr(ctx)("integrations.testNote") }, id);
  const [after] = await db.select({ s: webhooks.lastStatus }).from(webhooks).where(eq(webhooks.id, id));
  return { ok: true, message: tr(ctx)("integrations.toast.tested", { status: after?.s ?? 0 }) };
}

export type KeyResult = Result & { key?: string };
/** A new API key; the key is shown once. It acts as the admin who made it. */
export async function createApiKey(slug: string, name: string): Promise<KeyResult> {
  const ctx = await admin(slug); if (!ctx) return { ok: false, message: "Not allowed" };
  const t = tr(ctx);
  const v = z.string().trim().min(1).max(60).safeParse(name); if (!v.success) return { ok: false, message: t("integrations.err.name") };
  const key = newKey();
  const r = await writeWithEvents.insert(ctx, "apiKeys", { name: v.data, personId: ctx.me.id, hash: hashKey(key), prefix: key.slice(0, 8) }, { section: "settings" });
  return { ok: true, message: t("integrations.toast.key", { name: v.data }), undo: signUndo({ kind: "ops", ops: r.undo }), key };
}

export async function revokeApiKey(slug: string, id: string): Promise<Result> {
  const ctx = await admin(slug); if (!ctx) return { ok: false, message: "Not allowed" };
  const ops = await writeWithEvents.remove(ctx, "apiKeys", id, [], { section: "settings" });
  return ops.length ? { ok: true, message: tr(ctx)("integrations.toast.revoked"), undo: signUndo({ kind: "ops", ops }) } : { ok: false, message: "" };
}
