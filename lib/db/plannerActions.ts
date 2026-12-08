"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { dependencies, objectives } from "@/db/schema";
import { signUndo } from "./undoToken";
import { getCtx, type Ctx } from "./context";
import { writeWithEvents } from "./writeWithEvents";
import { canEditPlanItem } from "@/lib/domain/permissions";
import { LINK_KINDS } from "@/lib/domain/enums";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const Link = z.object({ fromId: z.string(), toId: z.string(), kind: z.enum(LINK_KINDS), note: z.string().trim().default(""), reviewOn: z.string().nullable().default(null) });
const LinkPatch = z.object({ kind: z.enum(LINK_KINDS), note: z.string().trim(), reviewOn: z.string().nullable() }).partial();

const fail = (ctx: Ctx, k: string): Result => ({ ok: false, message: ctx.t[k] ?? k });
async function obj(ctx: Ctx, id: string) {
  const [o] = await db.select().from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.id, id)));
  return o;
}

/** Strategy › Planner: link one objective to another unit's objective (depends on, delivered with, shares a KPI, needs input from, conflicts with). */
export async function linkStrategies(slug: string, input: z.input<typeof Link>): Promise<Result> {
  const ctx = await getCtx(slug);
  const v = Link.safeParse(input);
  if (!v.success || v.data.fromId === v.data.toId) return fail(ctx, "err.invalid");
  const [from, to] = await Promise.all([obj(ctx, v.data.fromId), obj(ctx, v.data.toId)]);
  if (!from || !to) return fail(ctx, "err.invalid");
  if (!canEditPlanItem(ctx.actor, from) && !canEditPlanItem(ctx.actor, to)) return fail(ctx, "err.notAllowed");
  const { undo } = await writeWithEvents.insert(ctx, "dependencies", { fromType: "objective", fromId: from.id, toType: "objective", toId: to.id, kind: v.data.kind, status: "active", note: v.data.note, reviewOn: v.data.reviewOn }, { section: "planner" });
  return { ok: true, message: fill(ctx.t["pl.toast.linked"] ?? "", { a: from.name, b: to.name }), undo: signUndo({ kind: "ops", ops: undo }) };
}

/** Change a link's kind, note or review date. */
export async function updateLink(slug: string, id: string, patch: z.input<typeof LinkPatch>): Promise<Result> {
  const ctx = await getCtx(slug);
  const [l] = await db.select().from(dependencies).where(and(eq(dependencies.orgId, ctx.org.id), eq(dependencies.id, id)));
  const v = LinkPatch.safeParse(patch);
  if (!l || l.fromType !== "objective" || !v.success) return fail(ctx, "err.invalid");
  const [from, to] = await Promise.all([obj(ctx, l.fromId), obj(ctx, l.toId)]);
  if (!(from && canEditPlanItem(ctx.actor, from)) && !(to && canEditPlanItem(ctx.actor, to))) return fail(ctx, "err.notAllowed");
  const ops = await writeWithEvents.update(ctx, "dependencies", id, v.data, { section: "planner" });
  return { ok: true, message: fill(ctx.t["pl.toast.linkSaved"] ?? "", { a: from?.name ?? "", b: to?.name ?? "" }), undo: signUndo({ kind: "ops", ops }) };
}

/** Remove a link between two strategies. */
export async function deleteLink(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const [l] = await db.select().from(dependencies).where(and(eq(dependencies.orgId, ctx.org.id), eq(dependencies.id, id)));
  if (!l || l.fromType !== "objective") return fail(ctx, "err.invalid");
  const [from, to] = await Promise.all([obj(ctx, l.fromId), obj(ctx, l.toId)]);
  if (!(from && canEditPlanItem(ctx.actor, from)) && !(to && canEditPlanItem(ctx.actor, to))) return fail(ctx, "err.notAllowed");
  const ops = await writeWithEvents.remove(ctx, "dependencies", id, [], { section: "planner" });
  return { ok: true, message: fill(ctx.t["pl.toast.unlinked"] ?? "", { a: from?.name ?? "", b: to?.name ?? "" }), undo: signUndo({ kind: "ops", ops }) };
}
