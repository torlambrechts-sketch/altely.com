"use server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { suggestions, objectives, keyResults, people } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { getUnits } from "./queries";
import { signUndo } from "./undoToken";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { notify } from "./notify";
import { canEditObjective } from "@/lib/domain/okrEdit";
import { canSeeObjective } from "@/lib/domain/visibility";
import { canSuggest, canDecide, suggestionError, targetSuggestionError } from "@/lib/domain/suggestions";
import { targetError } from "@/lib/domain/okrEdit";
import { formatValue } from "@/lib/domain/okr";
import { fileChange } from "./changeCore";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
const On = z.enum(["objective", "kr"]);
const Id = z.string().min(1).max(64);
const Field = z.enum(["title", "target"]).default("title");
const krRow = async (ctx: Ctx, id: string) => (await db.select().from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, ctx.org.id), eq(keyResults.id, id))))[0];

/** The item (objective or key result) with its title, owner, whether the viewer sees and may edit it, and where it opens. */
async function item(ctx: Ctx, on: "objective" | "kr", id: string) {
  const k = on === "kr" ? (await db.select().from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, ctx.org.id), eq(keyResults.id, id))))[0] : undefined;
  const objId = on === "kr" ? k?.objectiveId : id;
  if (!objId) return null;
  const [o] = await db.select().from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.id, objId)));
  if (!o || !canSeeObjective(ctx.actor, o, await getUnits(ctx.org.id))) return null;
  return { table: on === "kr" ? ("keyResults" as const) : ("objectives" as const), id, title: k?.title ?? o.title, ownerId: k?.ownerId ?? o.ownerId ?? null, unitId: o.unitId,
    canEdit: canEditObjective(ctx.actor, o), link: on === "kr" ? `home?tab=team&open=kr:${id}` : `execution?scope=all&open=obj:${id}` };
}

/**
 * Suggest a new title (AC21), or a new target for a key result (spec v17 Discussion tab): for people who see the item but cannot edit it.
 * The owner is told.
 */
export async function suggestTitle(slug: string, on: string, id: string, input: { value: string; note?: string; field?: string }): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const field = Field.parse(input.field);
  const it = await item(ctx, On.parse(on), Id.parse(id));
  if (!it || (field === "target" && it.table !== "keyResults")) return { ok: false, message: t("checkin.err.notFound") };
  if (!canSuggest(ctx.actor, it.canEdit, it.ownerId === ctx.me.id)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  let value = input.value.trim(), shown = value;
  if (field === "target") {
    const k = await krRow(ctx, it.id);
    if (!k) return { ok: false, message: t("checkin.err.notFound") };
    const bad = targetSuggestionError(k.target, value, (n) => targetError(k.direction ?? "increase", k.startValue, n));
    if (bad) return { ok: false, message: t(bad) };
    value = String(Number(value.replace(",", "."))); shown = formatValue(Number(value), k.format);
  } else {
    const bad = suggestionError(it.title, value);
    if (bad) return { ok: false, message: t(bad) };
  }
  const r = await writeWithEvents.insert(ctx, "suggestions", { on: On.parse(on), entityId: it.id, field, value, note: (input.note ?? "").trim().slice(0, 500), suggestedBy: ctx.me.id }, { section: "suggest", unitId: it.unitId });
  await notify(ctx.org.id, [it.ownerId], "review", { title: t(field === "target" ? "suggest.n.newTarget" : "suggest.n.new", { name: ctx.me.name, title: it.title, value: shown }), body: input.note, link: it.link }, ctx.me.id);
  return { ok: true, message: t("suggest.toast.sent", { title: it.title }), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

/** Accept (the title changes) or decline a pending suggestion; the decision is logged and the suggester is told. */
export async function decideSuggestion(slug: string, id: string, accept: boolean): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const [s] = await db.select().from(suggestions).where(and(eq(suggestions.orgId, ctx.org.id), eq(suggestions.id, Id.parse(id))));
  if (!s || s.status !== "pending") return { ok: false, message: t("change.err.notPending") };
  const it = await item(ctx, s.on, s.entityId);
  if (!it) return { ok: false, message: t("checkin.err.notFound") };
  if (!canDecide(it.canEdit, it.ownerId === ctx.me.id)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const ops: UndoOp[] = [];
  let shown = s.value, toast = "";
  // An accepted target goes the way of any target change: applied, or sent to the approver when the OKR is committed and running (AC12).
  if (accept && s.field === "target") {
    const k = await krRow(ctx, it.id);
    if (!k) return { ok: false, message: t("checkin.err.notFound") };
    shown = formatValue(Number(s.value), k.format);
    const by = s.suggestedBy ? (await db.select({ name: people.name }).from(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, s.suggestedBy))))[0]?.name : undefined;
    const r = await fileChange(ctx, it.id, { kind: "target", target: Number(s.value), reason: s.note || t("suggest.targetReason", { name: by ?? "—" }) });
    if (!r.ok) return r;
    ops.push(...r.ops); toast = r.message;
  }
  ops.unshift(...(await writeWithEvents.update(ctx, "suggestions", s.id, { status: accept ? "accepted" : "declined", decidedBy: ctx.me.id, decidedAt: new Date() }, { section: "suggest", unitId: it.unitId })));
  if (accept && s.field !== "target") ops.push(...(await writeWithEvents.update(ctx, it.table, it.id, { title: s.value }, { section: "suggest", unitId: it.unitId })));
  await notify(ctx.org.id, [s.suggestedBy], "review", { title: t(accept ? "suggest.n.accepted" : "suggest.n.declined", { name: ctx.me.name, value: shown }), link: it.link }, ctx.me.id);
  return { ok: true, message: toast || t(accept ? "suggest.toast.accepted" : "suggest.toast.declined", { value: shown }), undo: signUndo({ kind: "ops", ops }) };
}
