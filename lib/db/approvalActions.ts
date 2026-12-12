"use server";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { objectives, keyResults, periods, krInitiatives, people } from "@/db/schema";
import { getPeriods } from "./periods";
import { getCtx, type Ctx } from "./context";
import { getUnits } from "./queries";
import { signUndo } from "./undoToken";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { takeSnapshot } from "./snapshots";
import { notify } from "./notify";
import { canEditObjective } from "@/lib/domain/okrEdit";
import { sendBlockers, canReview, reviewerUnits, approveStep, reviewDueOn, approvedState, publishPlan } from "@/lib/domain/approval";
import { limitsOf } from "@/lib/domain/limits";
import { rulesOf } from "@/lib/domain/orgRules";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
const Id = z.string().min(1).max(64);

/** The people who review an objective (F9 setting), from the leads of the reviewing units. */
function reviewersOf(units: { id: string; parentId: string | null; leadId: string | null }[], unitId: string, ctx: Ctx): string[] {
  const set = limitsOf(ctx.org.settings).reviewer;
  return [...new Set(reviewerUnits(units, unitId, set).map((id) => units.find((u) => u.id === id)?.leadId).filter((x): x is string => !!x))];
}

async function context(ctx: Ctx, objId: string) {
  const [o] = await db.select().from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.id, Id.parse(objId))));
  if (!o) return null;
  const [units, krs, [p]] = await Promise.all([
    getUnits(ctx.org.id),
    db.select({ id: keyResults.id, startValue: keyResults.startValue, target: keyResults.target }).from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, ctx.org.id), eq(keyResults.objectiveId, o.id))),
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
  const b = sendBlockers({ top, supportsKrId: c.o.supportsKrId, pillarId: c.o.pillarId, krs: c.krs, supportsRequired: rulesOf(ctx.org.settings).supportsRequired });
  if (b.length) return { ok: false, message: t(`approval.block.${b[0]}`) };
  const ops = await writeWithEvents.update(ctx, "objectives", c.o.id, { approval: "in_review", reviewNote: "", approvedBy: [], reviewDue: reviewDueOn(new Date().toISOString().slice(0, 10)) }, { section: "approval" });
  // F9: every assigned reviewer is told (the setting: department lead, CEO or both).
  const leads = reviewersOf(c.units, c.o.unitId, ctx).filter((id) => id !== ctx.me.id);
  await notify(ctx.org.id, leads, "review", { title: t("approval.n.sent", { name: ctx.me.name, title: c.o.title }), link: link(c.o.id) }, ctx.me.id);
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

/**
 * Approve an objective in review, optionally with comments (F9). With "all must approve" it waits for every assigned reviewer; otherwise
 * (or when an admin approves) it is approved (next period, waits for Publish) or published at once (current period). Tells the owner.
 */
export async function approveObjective(slug: string, objId: string, comment = ""): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const n = z.string().trim().max(1000).safeParse(comment);
  if (!n.success) return { ok: false, message: t("approval.err.note") };
  const c = await context(ctx, objId);
  if (!c) return { ok: false, message: t("checkin.err.notFound") };
  const l = limitsOf(ctx.org.settings);
  if (!canReview(ctx.actor, c.o, c.units, l.reviewer)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (c.o.approval !== "in_review") return { ok: false, message: t("approval.err.state") };
  // AC3: what blocks sending to review also blocks approving (key results may have changed since).
  const b = sendBlockers({ top: !c.units.find((u) => u.id === c.o.unitId)?.parentId, supportsKrId: c.o.supportsKrId, pillarId: c.o.pillarId, krs: c.krs, supportsRequired: rulesOf(ctx.org.settings).supportsRequired });
  if (b.length) return { ok: false, message: t("approval.err.blocked", { reason: t(`approval.block.${b[0]}`) }) };
  const step = approveStep({ rule: l.reviewRule, reviewers: reviewersOf(c.units, c.o.unitId, ctx), approvedBy: c.o.approvedBy, me: ctx.me.id, isAdmin: ctx.actor.isAdmin });
  const note = n.data || c.o.reviewNote;
  const ops = await writeWithEvents.update(ctx, "objectives", c.o.id, step.done ? { approval: approvedState(c.periodState), reviewNote: n.data, approvedBy: step.approvedBy } : { approvedBy: step.approvedBy, reviewNote: note }, { section: "approval" });
  const key = step.done ? (n.data ? "approval.n.approvedWith" : "approval.n.approved") : "approval.n.partly";
  await notify(ctx.org.id, [c.o.ownerId], "review", { title: t(key, { name: ctx.me.name, title: c.o.title }), body: n.data || undefined, link: link(c.o.id) }, ctx.me.id);
  return { ok: true, message: t(step.done ? "approval.toast.approved" : "approval.toast.partly", { title: c.o.title }), undo: signUndo({ kind: "ops", ops }) };
}

/** Send an objective back to draft with what to change. Tells the owner. */
export async function requestChanges(slug: string, objId: string, note: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const n = z.string().trim().min(1).max(1000).safeParse(note);
  if (!n.success) return { ok: false, message: t("approval.err.note") };
  const c = await context(ctx, objId);
  if (!c) return { ok: false, message: t("checkin.err.notFound") };
  if (!canReview(ctx.actor, c.o, c.units, limitsOf(ctx.org.settings).reviewer)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (c.o.approval !== "in_review") return { ok: false, message: t("approval.err.state") };
  const ops = await writeWithEvents.update(ctx, "objectives", c.o.id, { approval: "draft", reviewNote: n.data, approvedBy: [] }, { section: "approval" });
  await notify(ctx.org.id, [c.o.ownerId], "review", { title: t("approval.n.changes", { name: ctx.me.name, title: c.o.title }), body: n.data, link: link(c.o.id) }, ctx.me.id);
  return { ok: true, message: t("approval.toast.changes", { title: c.o.title }), undo: signUndo({ kind: "ops", ops }) };
}

/**
 * Publish every approved objective of a period (admins). When that is every objective of the period it publishes the cycle (AC1):
 * the period becomes active (a running one moves to Closing) and each objective and key result owner is told.
 */
export async function publishApproved(slug: string, periodId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  if (!ctx.actor.isAdmin) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const pid = Id.parse(periodId);
  const all = await db.select({ id: objectives.id, ownerId: objectives.ownerId, approval: objectives.approval }).from(objectives)
    .where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.periodId, pid), isNull(objectives.deletedAt)));
  const rows = all.filter((o) => o.approval === "approved");
  if (!rows.length) return { ok: false, message: t("approval.err.noneApproved") };
  const ps = await getPeriods(ctx.org.id);
  const plan = publishPlan({ periodId: pid, approvedIds: rows.map((r) => r.id), unpublishedLeft: all.filter((o) => o.approval !== "approved" && o.approval !== "published").length, periods: ps });
  const ops: UndoOp[] = [];
  for (const r of rows) ops.push(...(await writeWithEvents.update(ctx, "objectives", r.id, { approval: "published" }, { section: "approval" })));
  if (plan.toClosing) ops.push(...(await writeWithEvents.update(ctx, "periods", plan.toClosing, { state: "closing" }, { section: "periods" })));
  if (plan.activate) {
    ops.push(...(await writeWithEvents.update(ctx, "periods", plan.activate, { state: "current" }, { section: "periods" })));
    ops.push(await takeSnapshot(ctx.org.id, plan.activate, "start", ctx.me.id)); // AC52
  }
  const krOwners = (await db.select({ ownerId: keyResults.ownerId }).from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, ctx.org.id), inArray(keyResults.objectiveId, rows.map((r) => r.id))))).map((k) => k.ownerId);
  const label = ps.find((p) => p.id === pid)?.label ?? "";
  // F9: publishing the whole cycle tells everyone; a partial publish tells the owners.
  const everyone = plan.whole ? (await db.select({ id: people.id }).from(people).where(eq(people.orgId, ctx.org.id))).map((p) => p.id) : [];
  await notify(ctx.org.id, [...new Set([...rows.map((r) => r.ownerId), ...krOwners, ...everyone])], "review",
    { title: plan.whole ? t("approval.n.cycle", { period: label }) : t("approval.n.published", { n: rows.length }), link: plan.whole ? "execution" : "execution?tab=planning" }, ctx.me.id);
  return { ok: true, message: plan.whole ? t("approval.toast.cycle", { period: label, n: rows.length }) : t("approval.toast.published", { n: rows.length }), undo: signUndo({ kind: "ops", ops }) };
}
