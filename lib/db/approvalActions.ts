"use server";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { objectives, keyResults, periods, krInitiatives } from "@/db/schema";
import { getPeriods } from "./periods";
import { getCtx, type Ctx } from "./context";
import { getUnits } from "./queries";
import { signUndo } from "./undoToken";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { notify } from "./notify";
import { canEditObjective } from "@/lib/domain/okrEdit";
import { sendBlockers, canReview, ancestors, approvedState } from "@/lib/domain/approval";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
const Id = z.string().min(1).max(64);

async function context(ctx: Ctx, objId: string) {
  const [o] = await db.select().from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.id, Id.parse(objId))));
  if (!o) return null;
  const [units, krs, [p]] = await Promise.all([
    getUnits(ctx.org.id),
    db.select({ id: keyResults.id, startValue: keyResults.startValue, target: keyResults.target }).from(keyResults).where(and(eq(keyResults.orgId, ctx.org.id), eq(keyResults.objectiveId, o.id))),
    o.periodId ? db.select({ state: periods.state }).from(periods).where(and(eq(periods.orgId, ctx.org.id), eq(periods.id, o.periodId))) : Promise.resolve([] as { state: string }[]),
  ]);
  const linked = new Set((await db.select({ k: krInitiatives.keyResultId }).from(krInitiatives).where(eq(krInitiatives.orgId, ctx.org.id))).map((r) => r.k));
  return { o, units, krs: krs.map((k) => ({ ...k, linked: linked.has(k.id) })), periodState: p?.state ?? null };
}
const link = (id: string) => `execution?tab=planning&open=obj:${id}`;

/** Send a draft objective to review (F9). Blocked without a supports link, key results, or with a target equal to its start (AC2, AC3). Tells the reviewers. */
export async function sendToReview(slug: string, objId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const c = await context(ctx, objId);
  if (!c) return { ok: false, message: t("checkin.err.notFound") };
  if (!canEditObjective(ctx.actor, c.o)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (c.o.approval !== "draft") return { ok: false, message: t("approval.err.state") };
  const top = !c.units.find((u) => u.id === c.o.unitId)?.parentId;
  const b = sendBlockers({ top, supportsKrId: c.o.supportsKrId, pillarId: c.o.pillarId, krs: c.krs });
  if (b.length) return { ok: false, message: t(`approval.block.${b[0]}`) };
  const ops = await writeWithEvents.update(ctx, "objectives", c.o.id, { approval: "in_review", reviewNote: "" }, { section: "approval" });
  const leads = ancestors(c.units, c.o.unitId).map((id) => c.units.find((u) => u.id === id)?.leadId).filter(Boolean);
  await notify(ctx.org.id, leads.slice(0, 1), "review", { title: t("approval.n.sent", { name: ctx.me.name, title: c.o.title }), link: link(c.o.id) }, ctx.me.id);
  return { ok: true, message: t("approval.toast.sent", { title: c.o.title }), undo: signUndo({ kind: "ops", ops }) };
}

/** Peer feedback (AC23): share a draft with the leads of sibling teams, or stop sharing it. Peers comment in its discussion; they cannot edit. */
export async function askPeerFeedback(slug: string, objId: string, on: boolean): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const c = await context(ctx, objId);
  if (!c) return { ok: false, message: t("checkin.err.notFound") };
  if (!canEditObjective(ctx.actor, c.o)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (c.o.approval !== "draft") return { ok: false, message: t("approval.err.state") };
  const ops = await writeWithEvents.update(ctx, "objectives", c.o.id, { peerFeedback: !!on }, { section: "approval" });
  if (on) {
    const parent = c.units.find((u) => u.id === c.o.unitId)?.parentId ?? null;
    const peers = c.units.filter((u) => u.id !== c.o.unitId && (u.parentId ?? null) === parent).map((u) => u.leadId).filter((id): id is string => !!id && id !== ctx.me.id);
    await notify(ctx.org.id, [...new Set(peers)], "review", { title: t("peer.n.asked", { name: ctx.me.name, title: c.o.title }), link: link(c.o.id) }, ctx.me.id);
  }
  return { ok: true, message: t(on ? "peer.toast.on" : "peer.toast.off", { title: c.o.title }), undo: signUndo({ kind: "ops", ops }) };
}

/** Approve an objective in review: approved (next period, waits for Publish) or published at once (current period). Tells the owner. */
export async function approveObjective(slug: string, objId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const c = await context(ctx, objId);
  if (!c) return { ok: false, message: t("checkin.err.notFound") };
  if (!canReview(ctx.actor, c.o, c.units)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (c.o.approval !== "in_review") return { ok: false, message: t("approval.err.state") };
  const ops = await writeWithEvents.update(ctx, "objectives", c.o.id, { approval: approvedState(c.periodState), reviewNote: "" }, { section: "approval" });
  await notify(ctx.org.id, [c.o.ownerId], "review", { title: t("approval.n.approved", { name: ctx.me.name, title: c.o.title }), link: link(c.o.id) }, ctx.me.id);
  return { ok: true, message: t("approval.toast.approved", { title: c.o.title }), undo: signUndo({ kind: "ops", ops }) };
}

/** Send an objective back to draft with what to change. Tells the owner. */
export async function requestChanges(slug: string, objId: string, note: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const n = z.string().trim().min(1).max(1000).safeParse(note);
  if (!n.success) return { ok: false, message: t("approval.err.note") };
  const c = await context(ctx, objId);
  if (!c) return { ok: false, message: t("checkin.err.notFound") };
  if (!canReview(ctx.actor, c.o, c.units)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (c.o.approval !== "in_review") return { ok: false, message: t("approval.err.state") };
  const ops = await writeWithEvents.update(ctx, "objectives", c.o.id, { approval: "draft", reviewNote: n.data }, { section: "approval" });
  await notify(ctx.org.id, [c.o.ownerId], "review", { title: t("approval.n.changes", { name: ctx.me.name, title: c.o.title }), body: n.data, link: link(c.o.id) }, ctx.me.id);
  return { ok: true, message: t("approval.toast.changes", { title: c.o.title }), undo: signUndo({ kind: "ops", ops }) };
}

/** Publish every approved objective of a period (admins). Owners are told. */
export async function publishApproved(slug: string, periodId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  if (!ctx.actor.isAdmin) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const rows = await db.select({ id: objectives.id, ownerId: objectives.ownerId }).from(objectives)
    .where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.periodId, Id.parse(periodId)), inArray(objectives.approval, ["approved"]), isNull(objectives.deletedAt)));
  if (!rows.length) return { ok: false, message: t("approval.err.noneApproved") };
  const ops: UndoOp[] = [];
  for (const r of rows) ops.push(...(await writeWithEvents.update(ctx, "objectives", r.id, { approval: "published" }, { section: "approval" })));
  // AC1: publishing the next cycle once the current one has moved to Closing (or there is none) makes it the active cycle.
  const ps = await getPeriods(ctx.org.id);
  const target = ps.find((p) => p.id === periodId);
  if (target?.state === "next" && !ps.some((p) => p.state === "current")) ops.push(...(await writeWithEvents.update(ctx, "periods", target.id, { state: "current" }, { section: "periods" })));
  await notify(ctx.org.id, rows.map((r) => r.ownerId), "review", { title: t("approval.n.published", { n: rows.length }), link: "execution?tab=planning" }, ctx.me.id);
  return { ok: true, message: t("approval.toast.published", { n: rows.length }), undo: signUndo({ kind: "ops", ops }) };
}
