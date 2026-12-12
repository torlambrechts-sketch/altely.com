"use server";
// The organisation's own OKR templates (F17): save an objective as a template (draft), admins publish it to the library.
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { objectives, keyResults, orgTemplates } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { canEditObjective } from "@/lib/domain/okrEdit";
import { canManageOrg } from "@/lib/domain/permissions";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);

/** Save an objective and its key results (start at 0, same targets) as a draft template. Whoever may edit the objective. */
export async function saveAsTemplate(slug: string, objId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const [o] = await db.select().from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.id, objId)));
  if (!o) return { ok: false, message: t("checkin.err.notFound") };
  if (!canEditObjective(ctx.actor, o)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const ks = await db.select().from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, ctx.org.id), eq(keyResults.objectiveId, o.id)));
  if (!ks.length) return { ok: false, message: t("library.err.krs") };
  const krs = ks.sort((a, b) => a.sort - b.sort).slice(0, 6).map((k) => ({ title: k.title, format: k.format, target: k.target, start: k.direction === "between" || k.direction === "decrease" ? k.startValue : 0, direction: k.direction }));
  const r = await writeWithEvents.insert(ctx, "orgTemplates", { ownerId: ctx.me.id, title: o.title, krs }, { section: "okrs" });
  return { ok: true, message: t("library.toast.saved", { title: o.title }), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

/** Publish a template to everyone's library, or take it back to draft. Admins. */
export async function publishTemplate(slug: string, id: string, published: boolean): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  if (!canManageOrg(ctx.actor)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const [x] = await db.select().from(orgTemplates).where(and(eq(orgTemplates.orgId, ctx.org.id), eq(orgTemplates.id, id)));
  if (!x) return { ok: false, message: t("checkin.err.notFound") };
  const ops = await writeWithEvents.update(ctx, "orgTemplates", id, { published }, { section: "okrs" });
  return { ok: true, message: t(published ? "library.toast.published" : "library.toast.unpublished", { title: x.title }), undo: signUndo({ kind: "ops", ops }) };
}
