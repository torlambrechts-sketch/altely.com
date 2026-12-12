"use server";
// Follow an objective (F12) and saved reports (F11).
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { follows, savedReports, objectives, annotations, units } from "@/db/schema";
import { annotationError } from "@/lib/domain/reports";
import { teamFollowPlan } from "@/lib/domain/teams";
import { load } from "./home";
import { getCtx, type Ctx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);

/** Whether I follow this objective. */
export async function followState(slug: string, objId: string): Promise<boolean> {
  const ctx = await getCtx(slug);
  return (await db.select({ id: follows.id }).from(follows).where(and(eq(follows.orgId, ctx.org.id), eq(follows.personId, ctx.me.id), eq(follows.objectiveId, objId)))).length > 0;
}

/** Follow or stop following an objective; followed objectives go into the weekly digest. Anyone who can see it, viewers too. */
export async function toggleFollow(slug: string, objId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const [o] = await db.select({ id: objectives.id, title: objectives.title }).from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.id, objId)));
  if (!o) return { ok: false, message: t("checkin.err.notFound") };
  const [f] = await db.select().from(follows).where(and(eq(follows.orgId, ctx.org.id), eq(follows.personId, ctx.me.id), eq(follows.objectiveId, objId)));
  const ops = f ? await writeWithEvents.remove(ctx, "follows", f.id, [], { section: "okrs" }) : (await writeWithEvents.insert(ctx, "follows", { personId: ctx.me.id, objectiveId: objId }, { section: "okrs" })).undo;
  return { ok: true, message: t(f ? "follow.toast.off" : "follow.toast.on", { title: o.title }), undo: signUndo({ kind: "ops", ops }) };
}

/** A team's objectives in the period (those I can see) and which of them I follow. */
async function teamFollows(ctx: Ctx, unitId: string, periodId?: string | null) {
  const d = await load(ctx, periodId);
  const ids = d.objs.filter((o) => o.unitId === unitId).map((o) => o.id);
  const mine = await db.select().from(follows).where(and(eq(follows.orgId, ctx.org.id), eq(follows.personId, ctx.me.id)));
  return { ids, mine, name: d.unitById.get(unitId)?.name ?? "" };
}

/** Whether I follow this team: every one of its objectives in the period. */
export async function teamFollowState(slug: string, unitId: string, periodId?: string | null): Promise<boolean> {
  const ctx = await getCtx(slug);
  const { ids, mine } = await teamFollows(ctx, unitId, periodId);
  return teamFollowPlan(ids, mine.map((f) => f.objectiveId)).on;
}

/** Follow or stop following a team (F20): follows or unfollows all its objectives in the period, with one Undo. */
export async function toggleTeamFollow(slug: string, unitId: string, periodId?: string | null): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const { ids, mine, name } = await teamFollows(ctx, unitId, periodId);
  if (!name) return { ok: false, message: t("checkin.err.notFound") };
  if (!ids.length) return { ok: false, message: t("follow.teamNone") };
  const plan = teamFollowPlan(ids, mine.map((f) => f.objectiveId));
  const ops = [];
  for (const id of plan.add) ops.push(...(await writeWithEvents.insert(ctx, "follows", { personId: ctx.me.id, objectiveId: id }, { section: "okrs" })).undo);
  for (const id of plan.remove) { const f = mine.find((x) => x.objectiveId === id); if (f) ops.push(...(await writeWithEvents.remove(ctx, "follows", f.id, [], { section: "okrs" }))); }
  return { ok: true, message: t(plan.on ? "follow.toast.teamOff" : "follow.toast.teamOn", { team: name, n: ids.length }), undo: signUndo({ kind: "ops", ops }) };
}

const SaveInput = z.object({ name: z.string().trim().min(1).max(80), query: z.string().max(400).regex(/^[a-z0-9=&_.:-]*$/i), shared: z.boolean().default(false) });

/** Save the open report with its filters. */
export async function saveReport(slug: string, input: z.input<typeof SaveInput>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = SaveInput.safeParse(input); if (!v.success) return { ok: false, message: t("reports.err.name") };
  const r = await writeWithEvents.insert(ctx, "savedReports", { ...v.data, ownerId: ctx.me.id }, { section: "reports" });
  return { ok: true, message: t("reports.toast.saved", { name: v.data.name }), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

async function mineOf(ctx: Ctx, id: string) {
  const [r] = await db.select().from(savedReports).where(and(eq(savedReports.orgId, ctx.org.id), eq(savedReports.id, id)));
  return r && (r.ownerId === ctx.me.id || ctx.actor.isAdmin) ? r : null;
}

/** Share a saved report with everyone, or make it private again (its owner or an admin). */
export async function shareReport(slug: string, id: string, shared: boolean): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const r = await mineOf(ctx, id); if (!r) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const ops = await writeWithEvents.update(ctx, "savedReports", id, { shared }, { section: "reports" });
  return { ok: true, message: t(shared ? "reports.toast.shared" : "reports.toast.unshared", { name: r.name }), undo: signUndo({ kind: "ops", ops }) };
}

/** Delete a saved report (its owner or an admin). Undo brings it back. */
export async function deleteReport(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const r = await mineOf(ctx, id); if (!r) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const ops = await writeWithEvents.remove(ctx, "savedReports", id, [], { section: "reports" });
  return { ok: true, message: t("reports.toast.deleted", { name: r.name }), undo: signUndo({ kind: "ops", ops }) };
}

/** F11: email a saved report to its owner every week, or stop (its owner). Undo. */
export async function emailReport(slug: string, id: string, on: boolean): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const [r] = await db.select().from(savedReports).where(and(eq(savedReports.orgId, ctx.org.id), eq(savedReports.id, String(id ?? ""))));
  if (!r || r.ownerId !== ctx.me.id) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const ops = await writeWithEvents.update(ctx, "savedReports", id, { emailWeekly: !!on }, { section: "reports" });
  return { ok: true, message: t(on ? "reports.toast.emailOn" : "reports.toast.emailOff", { name: r.name }), undo: signUndo({ kind: "ops", ops }) };
}

/** F11: annotate a date with an event; it shows on every chart for that scope. Admins anywhere; leads for their units. Undo. */
export async function addAnnotation(slug: string, input: { on: string; label: string; unitId: string | null }): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const a = { on: String(input?.on ?? ""), label: String(input?.label ?? "").trim(), unitId: input?.unitId ? String(input.unitId) : null };
  const err = annotationError(a); if (err) return { ok: false, message: t(err) };
  if (!(ctx.actor.isAdmin || (a.unitId && ctx.actor.leadOf.includes(a.unitId)))) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (a.unitId && !(await db.select({ id: units.id }).from(units).where(and(eq(units.orgId, ctx.org.id), eq(units.id, a.unitId)))).length) return { ok: false, message: t("okrEdit.err.invalid") };
  const r = await writeWithEvents.insert(ctx, "annotations", a, { section: "reports", unitId: a.unitId });
  return { ok: true, message: t("annotate.toast.added", { label: a.label }), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

/** F11: remove an annotation (admins, or the lead of its unit). Undo. */
export async function deleteAnnotation(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const [a] = await db.select().from(annotations).where(and(eq(annotations.orgId, ctx.org.id), eq(annotations.id, String(id ?? ""))));
  if (!a || !(ctx.actor.isAdmin || (a.unitId && ctx.actor.leadOf.includes(a.unitId)))) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const ops = await writeWithEvents.remove(ctx, "annotations", a.id, [], { section: "reports" });
  return { ok: true, message: t("annotate.toast.deleted", { label: a.label }), undo: signUndo({ kind: "ops", ops }) };
}
