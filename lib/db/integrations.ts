import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { webhooks, apiKeys } from "@/db/schema";
import type { Ctx } from "./context";
import { ctxForPerson } from "./context";
import { eventText, webhookBody, wants, type WebhookKind } from "@/lib/domain/integrations";

/** Send an event to the org's webhooks (Slack, Teams or JSON). Never throws; each hook has 3 seconds. The demo org records but does not send. */
export async function dispatch(ctx: Ctx, event: string, data: Record<string, unknown>, onlyId?: string) {
  try {
    const hooks = (await db.select().from(webhooks).where(eq(webhooks.orgId, ctx.org.id))).filter((h) => (onlyId ? h.id === onlyId : wants(h.events, event)));
    const text = eventText(event, data, (s) => ctx.t[`okr.status.${s}`] ?? s);
    const at = new Date().toISOString();
    await Promise.all(hooks.map(async (h) => {
      let status = 0;
      if (!ctx.org.isDemo) {
        try {
          const r = await fetch(h.url, { method: "POST", headers: { "content-type": "application/json", "user-agent": "Altely-Webhooks/1" }, body: JSON.stringify(webhookBody(h.kind as WebhookKind, event, data, text, at)), signal: AbortSignal.timeout(3000), redirect: "manual" });
          status = r.status;
        } catch { status = 0; }
      } else status = 204;
      await db.update(webhooks).set({ lastStatus: status, lastAt: new Date() }).where(eq(webhooks.id, h.id));
    }));
  } catch { /* integrations never break a write */ }
}

export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");
export const newKey = () => `alt_${randomBytes(24).toString("base64url")}`;

/** The context of an API request from its `Authorization: Bearer alt_…` header, or null. */
export async function apiCtx(req: Request): Promise<Ctx | null> {
  const key = req.headers.get("authorization")?.match(/^Bearer\s+(alt_[\w-]+)$/)?.[1];
  if (!key) return null;
  const [row] = await db.select().from(apiKeys).where(eq(apiKeys.hash, hashKey(key)));
  if (!row) return null;
  await db.update(apiKeys).set({ lastUsedAt: new Date() }).where(and(eq(apiKeys.id, row.id)));
  return ctxForPerson(row.orgId, row.personId, "api");
}

/** Settings › Integrations: the org's webhooks and API keys (never the key itself). */
export async function integrationList(ctx: Ctx) {
  const [hs, ks] = await Promise.all([db.select().from(webhooks).where(eq(webhooks.orgId, ctx.org.id)), db.select().from(apiKeys).where(eq(apiKeys.orgId, ctx.org.id))]);
  return {
    hooks: hs.map((h) => ({ id: h.id, kind: h.kind, url: h.url.replace(/^(https:\/\/[^/]+\/).{6,}(.{4})$/, "$1…$2"), events: h.events, lastStatus: h.lastStatus, lastAt: h.lastAt?.toISOString() ?? null })),
    keys: ks.map((k) => ({ id: k.id, name: k.name, prefix: k.prefix, lastUsedAt: k.lastUsedAt?.toISOString() ?? null, createdAt: k.createdAt.toISOString() })),
  };
}
