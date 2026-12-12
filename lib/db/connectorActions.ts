"use server";
// Data connectors (F15): Jira/Linear connections (admins) and a key result's data source (whoever may edit the objective).
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { connections, krSources, keyResults, objectives } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { encrypt, syncSource } from "./connectors";
import { canManageOrg } from "@/lib/domain/permissions";
import { canEditObjective } from "@/lib/domain/okrEdit";
import { CONNECTION_KINDS, SOURCE_KINDS, sourceError, siteError, isStale } from "@/lib/domain/connectors";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
const ConnInput = z.object({ kind: z.enum(CONNECTION_KINDS), site: z.string().trim().max(200).default(""), account: z.string().trim().max(200).default(""), token: z.string().trim().min(8).max(500) });

/** Connect Jira or Linear (admins). Replaces an existing connection of that kind. */
export async function saveConnection(slug: string, input: z.input<typeof ConnInput>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  if (!canManageOrg(ctx.actor)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const v = ConnInput.safeParse(input); if (!v.success) return { ok: false, message: t("connectors.err.token") };
  if (v.data.kind === "jira" && (siteError(v.data.site) || !v.data.account.includes("@"))) return { ok: false, message: t("connectors.err.site") };
  if (v.data.kind === "salesforce" && siteError(v.data.site)) return { ok: false, message: t("connectors.err.sfSite") };
  if (v.data.kind === "slack" && (!/^T[A-Z0-9]{6,}$/.test(v.data.site) || !v.data.token.startsWith("xoxb-"))) return { ok: false, message: t("connectors.err.slack") };
  const values = { kind: v.data.kind, site: v.data.kind === "jira" || v.data.kind === "salesforce" || v.data.kind === "slack" ? v.data.site.replace(/\/$/, "") : "", account: v.data.kind === "jira" ? v.data.account : "", tokenEnc: encrypt(v.data.token) };
  const [old] = await db.select().from(connections).where(and(eq(connections.orgId, ctx.org.id), eq(connections.kind, v.data.kind)));
  const ops = old ? await writeWithEvents.update(ctx, "connections", old.id, values, { section: "settings" }) : (await writeWithEvents.insert(ctx, "connections", values, { section: "settings" })).undo;
  return { ok: true, message: t("connectors.toast.connected", { kind: t(`connectors.kind.${v.data.kind}`) }), undo: signUndo({ kind: "ops", ops }) };
}

export async function removeConnection(slug: string, kind: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  if (!canManageOrg(ctx.actor)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const [c] = await db.select().from(connections).where(and(eq(connections.orgId, ctx.org.id), eq(connections.kind, kind as "jira")));
  if (!c) return { ok: false, message: "" };
  const ops = await writeWithEvents.remove(ctx, "connections", c.id, [], { section: "settings" });
  return { ok: true, message: t("connectors.toast.disconnected", { kind: t(`connectors.kind.${c.kind}`) }), undo: signUndo({ kind: "ops", ops }) };
}

async function editable(ctx: Ctx, krId: string) {
  const [k] = await db.select({ id: keyResults.id, objectiveId: keyResults.objectiveId }).from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, ctx.org.id), eq(keyResults.id, krId)));
  if (!k) return null;
  const [o] = await db.select({ unitId: objectives.unitId, ownerId: objectives.ownerId }).from(objectives).where(eq(objectives.id, k.objectiveId));
  return o && canEditObjective(ctx.actor, o) ? k : null;
}

export type SourceView = { kind: (typeof SOURCE_KINDS)[number]; query: string; measure: string; lastValue: number | null; lastAt: string | null; lastError: string; /** F15: failing for 7+ days, the value is stale. */ stale: boolean } | null;

/** The key result's data source, and whether I may change it. */
export async function krSourceOf(slug: string, krId: string): Promise<{ source: SourceView; canEdit: boolean; connected: string[] }> {
  const ctx = await getCtx(slug);
  const [s] = await db.select().from(krSources).where(and(eq(krSources.orgId, ctx.org.id), eq(krSources.keyResultId, krId)));
  const conns = await db.select({ kind: connections.kind }).from(connections).where(eq(connections.orgId, ctx.org.id));
  return { source: s ? { kind: s.kind, query: s.query, measure: s.measure, lastValue: s.lastValue, lastAt: s.lastAt?.toISOString() ?? null, lastError: s.lastError, stale: isStale(s, new Date()) } : null,
    canEdit: !!(await editable(ctx, krId)), connected: ctx.org.isDemo ? ["jira", "linear"] : conns.map((c) => c.kind) };
}

const SourceInput = z.object({ kind: z.enum(SOURCE_KINDS), query: z.string().trim().max(500), measure: z.string().trim().max(100).default("") });

export async function setKrSource(slug: string, krId: string, input: z.input<typeof SourceInput>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  if (!(await editable(ctx, krId))) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const v = SourceInput.safeParse(input); if (!v.success) return { ok: false, message: t("connectors.err.query") };
  const err = sourceError(v.data.kind, v.data.query, v.data.measure); if (err) return { ok: false, message: t(err) };
  const [old] = await db.select().from(krSources).where(and(eq(krSources.orgId, ctx.org.id), eq(krSources.keyResultId, krId)));
  const ops = old ? await writeWithEvents.update(ctx, "krSources", old.id, { ...v.data, lastError: "" }, { section: "okrs" })
    : (await writeWithEvents.insert(ctx, "krSources", { ...v.data, keyResultId: krId }, { section: "okrs" })).undo;
  return { ok: true, message: t("connectors.toast.source", { kind: t(`connectors.kind.${v.data.kind}`) }), undo: signUndo({ kind: "ops", ops }) };
}

export async function removeKrSource(slug: string, krId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  if (!(await editable(ctx, krId))) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const [s] = await db.select().from(krSources).where(and(eq(krSources.orgId, ctx.org.id), eq(krSources.keyResultId, krId)));
  if (!s) return { ok: false, message: "" };
  const ops = await writeWithEvents.remove(ctx, "krSources", s.id, [], { section: "okrs" });
  return { ok: true, message: t("connectors.toast.sourceRemoved"), undo: signUndo({ kind: "ops", ops }) };
}

/** Sync now: fetch the value and record it as this week's check-in by the owner (Undo removes that check-in). */
export async function syncKrNow(slug: string, krId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  if (!(await editable(ctx, krId))) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const [s] = await db.select().from(krSources).where(and(eq(krSources.orgId, ctx.org.id), eq(krSources.keyResultId, krId)));
  if (!s) return { ok: false, message: "" };
  const r = await syncSource(s);
  return r.ok ? { ok: true, message: t("connectors.toast.synced"), undo: r.undo } : { ok: false, message: t("connectors.err.sync", { why: r.message }) };
}
