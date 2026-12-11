"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { changeRequests, keyResults, objectives, people } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { getUnits } from "./queries";
import { signUndo } from "./undoToken";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { notify } from "./notify";
import { objectivePeriod } from "./periods";
import { canEditObjective, targetError } from "@/lib/domain/okrEdit";
import { canApproveChange, needsApproval, changePatch } from "@/lib/domain/changes";
import { supportLinks, krChildren } from "./krTree";
import { limitsOf } from "@/lib/domain/limits";
import { ancestors } from "@/lib/domain/approval";
import { formatValue } from "@/lib/domain/okr";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);

async function krContext(ctx: Ctx, krId: string) {
  const [k] = await db.select().from(keyResults).where(and(eq(keyResults.orgId, ctx.org.id), eq(keyResults.id, krId)));
  if (!k) return null;
  const [[o], units, per] = await Promise.all([
    db.select().from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.id, k.objectiveId))),
    getUnits(ctx.org.id), objectivePeriod(ctx, k.objectiveId),
  ]);
  return o ? { k, o, units, running: per?.state === "current", approver: canApproveChange(ctx.actor, k.unitId, units) } : null;
}
const link = (krId: string) => `home?tab=team&open=kr:${krId}`;

const ChangeInput = z.object({
  kind: z.enum(["target", "due", "owner", "weight", "drop"]),
  target: z.coerce.number().finite().optional(), weight: z.coerce.number().int().min(1).max(3).optional(),
  dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish(), ownerId: z.string().min(1).max(64).nullish(),
  reason: z.string().trim().min(1).max(500), effectiveOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish(),
});

/** Apply an approved change to its key result: set the field, or delete the key result (drop). Returns the undo ops. */
async function applyChange(ctx: Ctx, k: typeof keyResults.$inferSelect, cr: { kind: string; after: number; afterText: string }): Promise<UndoOp[]> {
  if (cr.kind === "drop") return [...(await writeWithEvents.remove(ctx, "keyResults", k.id, await krChildren(ctx, [k.id]), { section: "change", unitId: k.unitId })), ...(await supportLinks(ctx, [k.id]))];
  const patch = changePatch(cr);
  return patch ? await writeWithEvents.update(ctx, "keyResults", k.id, patch, { section: "change", unitId: k.unitId }) : [];
}

/**
 * F10 change requests during the period: change target, due date, owner or weight, or drop the key result, each with a reason.
 * Approvers (and aspirational OKRs, per the org's mode) apply it at once; otherwise it waits for the approver, who is told (AC12).
 */
export async function requestChange(slug: string, krId: string, input: z.input<typeof ChangeInput>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = ChangeInput.safeParse(input);
  if (!v.success) return { ok: false, message: t(v.error.issues.some((i) => i.path[0] === "reason") ? "change.err.reason" : "okrEdit.err.target") };
  const c = await krContext(ctx, krId);
  if (!c) return { ok: false, message: t("checkin.err.notFound") };
  if (!(c.k.ownerId === ctx.me.id || canEditObjective(ctx.actor, c.o))) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (!c.running) return { ok: false, message: t("change.err.notRunning") };
  const d = v.data;
  let before = 0, after = 0, beforeText = "", afterText = "";
  if (d.kind === "target") {
    if (d.target == null) return { ok: false, message: t("okrEdit.err.target") };
    if (d.target === c.k.target) return { ok: false, message: t("change.err.same") };
    const bad = targetError(c.k.direction ?? "increase", c.k.startValue, d.target);
    if (bad) return { ok: false, message: t(bad) };
    before = c.k.target; after = d.target;
  } else if (d.kind === "weight") {
    if (d.weight == null || d.weight === (c.k.weight ?? 1)) return { ok: false, message: t("change.err.same") };
    before = c.k.weight ?? 1; after = d.weight;
  } else if (d.kind === "due") {
    if ((d.dueOn ?? null) === (c.k.dueOn ?? null)) return { ok: false, message: t("change.err.same") };
    beforeText = c.k.dueOn ?? ""; afterText = d.dueOn ?? "";
  } else if (d.kind === "owner") {
    if ((d.ownerId ?? null) === (c.k.ownerId ?? null)) return { ok: false, message: t("change.err.same") };
    if (d.ownerId) { const [p] = await db.select({ id: people.id }).from(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, d.ownerId))); if (!p) return { ok: false, message: t("okrEdit.err.invalid") }; }
    beforeText = c.k.ownerId ?? ""; afterText = d.ownerId ?? "";
  }
  const pending = needsApproval({ committed: c.o.kind !== "aspirational", running: c.running, approver: c.approver }, limitsOf(ctx.org.settings).targetApproval);
  const r = await writeWithEvents.insert(ctx, "changeRequests", { keyResultId: c.k.id, kind: d.kind, before, after, beforeText, afterText, reason: d.reason, effectiveOn: d.effectiveOn ?? null, requestedBy: ctx.me.id,
    status: pending ? "pending" : "approved", decidedBy: pending ? null : ctx.me.id, decidedAt: pending ? null : new Date() }, { section: "change", unitId: c.k.unitId });
  const ops: UndoOp[] = [...r.undo];
  if (!pending) ops.unshift(...(await applyChange(ctx, c.k, { kind: d.kind, after, afterText })));
  const what = await describe(ctx, c.k, { kind: d.kind, before, after, beforeText, afterText });
  if (pending) {
    const leads = [c.k.unitId, ...ancestors(c.units, c.k.unitId)].map((id) => c.units.find((u) => u.id === id)?.leadId).filter((x): x is string => !!x && x !== ctx.me.id);
    const fmt = (n: number) => formatValue(n, c.k.format);
    await notify(ctx.org.id, leads.slice(0, 1), "review", { title: d.kind === "target" ? t("change.n.requested", { name: ctx.me.name, title: c.k.title, from: fmt(before), to: fmt(after) }) : t("change.n.requestedAny", { name: ctx.me.name, title: c.k.title, what }), body: d.reason, link: link(c.k.id) }, ctx.me.id);
  }
  const key = d.kind === "target" ? (pending ? "change.toast.requested" : "change.toast.applied") : pending ? "change.toast.requestedAny" : "change.toast.appliedAny";
  return { ok: true, message: t(key, { title: c.k.title, what, to: formatValue(after, c.k.format) }), undo: signUndo({ kind: "ops", ops }) };
}

/** "Target 10 → 12", "Due date 31 Dec → 15 Jan", "Owner Ana → Ben", "Drop the key result", "New key result". */
async function describe(ctx: Ctx, k: typeof keyResults.$inferSelect, c: { kind: string; before: number; after: number; beforeText: string; afterText: string }): Promise<string> {
  const t = tr(ctx);
  if (c.kind === "drop" || c.kind === "add") return t(`change.what.${c.kind}`);
  if (c.kind === "target" || c.kind === "weight") { const f = (n: number) => (c.kind === "target" ? formatValue(n, k.format) : String(n)); return t(`change.what.${c.kind}`, { from: f(c.before), to: f(c.after) }); }
  if (c.kind === "due") return t("change.what.due", { from: c.beforeText || "—", to: c.afterText || "—" });
  const names = new Map((await db.select({ id: people.id, name: people.name }).from(people).where(eq(people.orgId, ctx.org.id))).map((p) => [p.id, p.name]));
  return t("change.what.owner", { from: names.get(c.beforeText) ?? "—", to: names.get(c.afterText) ?? "—" });
}

/** Change a key result's target mid-period with a reason (AC12); see requestChange. */
export async function requestTargetChange(slug: string, krId: string, input: { target: number; reason: string; effectiveOn?: string | null }): Promise<Result> {
  return requestChange(slug, krId, { kind: "target", ...input });
}

/** Approve (the target changes, a marker appears on the chart) or reject a pending change. The requester is told. */
export async function decideChange(slug: string, id: string, approve: boolean, note = ""): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const [cr] = await db.select().from(changeRequests).where(and(eq(changeRequests.orgId, ctx.org.id), eq(changeRequests.id, z.string().min(1).max(64).parse(id))));
  if (!cr || cr.status !== "pending") return { ok: false, message: t("change.err.notPending") };
  const c = await krContext(ctx, cr.keyResultId);
  if (!c) return { ok: false, message: t("checkin.err.notFound") };
  if (!c.approver) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const what = await describe(ctx, c.k, cr);
  const ops: UndoOp[] = await writeWithEvents.update(ctx, "changeRequests", cr.id, { status: approve ? "approved" : "rejected", decidedBy: ctx.me.id, decidedAt: new Date(), decisionNote: note.slice(0, 500) }, { section: "change", unitId: c.k.unitId });
  // Approving applies it; rejecting a new key result (add) takes that key result away again.
  // Undo runs in order: put the key result back (drop) before the request's status.
  if (approve) ops.unshift(...(await applyChange(ctx, c.k, cr)));
  else if (cr.kind === "add") ops.unshift(...(await applyChange(ctx, c.k, { ...cr, kind: "drop" })));
  const tg = cr.kind === "target";
  const v = { name: ctx.me.name, title: c.k.title, what, to: formatValue(cr.after, c.k.format) };
  await notify(ctx.org.id, [cr.requestedBy], "review", { title: t(approve ? (tg ? "change.n.approved" : "change.n.approvedAny") : tg ? "change.n.rejected" : "change.n.rejectedAny", v), link: link(c.k.id) }, ctx.me.id);
  return { ok: true, message: t(approve ? (tg ? "change.toast.approved" : "change.toast.approvedAny") : tg ? "change.toast.rejected" : "change.toast.rejectedAny", v), undo: signUndo({ kind: "ops", ops }) };
}
