"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { changeRequests, keyResults, objectives } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { getUnits } from "./queries";
import { signUndo } from "./undoToken";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { notify } from "./notify";
import { objectivePeriod } from "./periods";
import { canEditObjective, targetError } from "@/lib/domain/okrEdit";
import { canApproveChange, needsApproval } from "@/lib/domain/changes";
import { limitsOf } from "@/lib/domain/limits";
import { ancestors } from "@/lib/domain/approval";
import { formatValue } from "@/lib/domain/okr";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
const Input = z.object({ target: z.coerce.number().finite(), reason: z.string().trim().min(1).max(500), effectiveOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish() });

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

/** Change a key result's target mid-period with a reason. Approvers (and aspirational OKRs) apply it at once; otherwise it waits for the approver, who is told (AC12). */
export async function requestTargetChange(slug: string, krId: string, input: z.input<typeof Input>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = Input.safeParse(input);
  if (!v.success) return { ok: false, message: t(v.error.issues.some((i) => i.path[0] === "reason") ? "change.err.reason" : "okrEdit.err.target") };
  const c = await krContext(ctx, krId);
  if (!c) return { ok: false, message: t("checkin.err.notFound") };
  if (!(c.k.ownerId === ctx.me.id || canEditObjective(ctx.actor, c.o))) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (!c.running) return { ok: false, message: t("change.err.notRunning") };
  if (v.data.target === c.k.target) return { ok: false, message: t("change.err.same") };
  const bad = targetError(c.k.direction ?? "increase", c.k.startValue, v.data.target);
  if (bad) return { ok: false, message: t(bad) };
  const pending = needsApproval({ committed: c.o.kind !== "aspirational", running: c.running, approver: c.approver }, limitsOf(ctx.org.settings).targetApproval);
  const fmt = (n: number) => formatValue(n, c.k.format);
  const r = await writeWithEvents.insert(ctx, "changeRequests", { keyResultId: c.k.id, before: c.k.target, after: v.data.target, reason: v.data.reason, effectiveOn: v.data.effectiveOn ?? null, requestedBy: ctx.me.id,
    status: pending ? "pending" : "approved", decidedBy: pending ? null : ctx.me.id, decidedAt: pending ? null : new Date() }, { section: "change", unitId: c.k.unitId });
  const ops: UndoOp[] = [...r.undo];
  if (!pending) ops.unshift(...(await writeWithEvents.update(ctx, "keyResults", c.k.id, { target: v.data.target }, { section: "change", unitId: c.k.unitId })));
  if (pending) {
    const leads = [c.k.unitId, ...ancestors(c.units, c.k.unitId)].map((id) => c.units.find((u) => u.id === id)?.leadId).filter((x): x is string => !!x && x !== ctx.me.id);
    await notify(ctx.org.id, leads.slice(0, 1), "review", { title: t("change.n.requested", { name: ctx.me.name, title: c.k.title, from: fmt(c.k.target), to: fmt(v.data.target) }), body: v.data.reason, link: link(c.k.id) }, ctx.me.id);
  }
  return { ok: true, message: t(pending ? "change.toast.requested" : "change.toast.applied", { title: c.k.title, to: fmt(v.data.target) }), undo: signUndo({ kind: "ops", ops }) };
}

/** Approve (the target changes, a marker appears on the chart) or reject a pending change. The requester is told. */
export async function decideChange(slug: string, id: string, approve: boolean, note = ""): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const [cr] = await db.select().from(changeRequests).where(and(eq(changeRequests.orgId, ctx.org.id), eq(changeRequests.id, z.string().min(1).max(64).parse(id))));
  if (!cr || cr.status !== "pending") return { ok: false, message: t("change.err.notPending") };
  const c = await krContext(ctx, cr.keyResultId);
  if (!c) return { ok: false, message: t("checkin.err.notFound") };
  if (!c.approver) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const fmt = (n: number) => formatValue(n, c.k.format);
  const ops: UndoOp[] = await writeWithEvents.update(ctx, "changeRequests", cr.id, { status: approve ? "approved" : "rejected", decidedBy: ctx.me.id, decidedAt: new Date(), decisionNote: note.slice(0, 500) }, { section: "change", unitId: c.k.unitId });
  if (approve) ops.push(...(await writeWithEvents.update(ctx, "keyResults", c.k.id, { target: cr.after }, { section: "change", unitId: c.k.unitId })));
  await notify(ctx.org.id, [cr.requestedBy], "review", { title: t(approve ? "change.n.approved" : "change.n.rejected", { name: ctx.me.name, title: c.k.title, to: fmt(cr.after) }), link: link(c.k.id) }, ctx.me.id);
  return { ok: true, message: t(approve ? "change.toast.approved" : "change.toast.rejected", { title: c.k.title, to: fmt(cr.after) }), undo: signUndo({ kind: "ops", ops }) };
}
