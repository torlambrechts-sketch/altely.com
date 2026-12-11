"use server";
import { getCtx } from "./context";
import { getPeriods } from "./periods";
import { signUndo } from "./undoToken";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { canManageOrg } from "@/lib/domain/permissions";
import { startNext, closingCandidate, annualCycle, ungradedCount } from "@/lib/domain/periods";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { objectives } from "@/db/schema";
import { fill } from "@/lib/domain/format";
import { takeSnapshot } from "./snapshots";
import type { Result } from "./actions";

/** Close the current period and start the next one (a new next period follows it). Admins only. Undo reopens the old one. */
export async function startNextPeriod(slug: string, opts: { confirmUngraded?: boolean } = {}): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  if (!canManageOrg(ctx.actor)) return { ok: false, message: t("period.err.notAllowed") };
  const ps = await getPeriods(ctx.org.id);
  const plan = startNext(ps);
  if (!plan.close && !plan.promote) return { ok: false, message: t("period.err.none") };
  if (plan.close && !opts.confirmUngraded) {
    // AC13 (v18): ungraded objectives no longer block; the admin sees who is not done (the confirm lists them) and confirms. Without that confirmation it still stops.
    const left = ungradedCount(await db.select({ decision: objectives.decision, deletedAt: objectives.deletedAt }).from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.periodId, plan.close))));
    if (left) return { ok: false, message: t("period.err.ungraded", { n: left, label: ps.find((p) => p.id === plan.close)?.label ?? "" }) };
  }
  const meta = { section: "periods" };
  const ops: UndoOp[] = [];
  if (plan.close) ops.push(...(await writeWithEvents.update(ctx, "periods", plan.close, { state: "closed" }, meta)));
  if (plan.promote) ops.push(...(await writeWithEvents.update(ctx, "periods", plan.promote, { state: "current" }, meta)));
  let createdCurrent: string | null = null;
  for (const c of plan.create) {
    const r = await writeWithEvents.insert(ctx, "periods", { ...c, label: c.label }, meta);
    ops.push(...r.undo);
    if (c.state === "current") createdCurrent = r.id;
  }
  const now = plan.promote ? ps.find((p) => p.id === plan.promote)!.label : plan.create.find((c) => c.state === "current")!.label;
  // AC52: the closed period's close snapshot and the new current period's start snapshot.
  if (plan.close) ops.push(await takeSnapshot(ctx.org.id, plan.close, "close", ctx.me.id));
  const started = plan.promote ?? createdCurrent;
  if (started) ops.push(await takeSnapshot(ctx.org.id, started, "start", ctx.me.id));
  // Undo in reverse: remove the new periods first, then restore the states.
  return { ok: true, message: t("period.toast.started", { label: now }), undo: signUndo({ kind: "ops", ops: ops.reverse() }) };
}

/** Move the current quarter to Closing (F1): grading stays open, check-ins lock. Admins only; Undo makes it current again. */
export async function startClosing(slug: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  if (!canManageOrg(ctx.actor)) return { ok: false, message: t("period.err.notAllowed") };
  const p = closingCandidate(await getPeriods(ctx.org.id));
  if (!p) return { ok: false, message: t("period.err.none") };
  const ops = await writeWithEvents.update(ctx, "periods", p.id, { state: "closing" }, { section: "periods" });
  return { ok: true, message: t("period.toast.closing", { label: p.label }), undo: signUndo({ kind: "ops", ops }) };
}

/** Add an annual cycle for company objectives (F1), next to the quarters. Admins only; Undo removes it. */
export async function addAnnualCycle(slug: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  if (!canManageOrg(ctx.actor)) return { ok: false, message: t("period.err.notAllowed") };
  const c = annualCycle(await getPeriods(ctx.org.id));
  if (!c) return { ok: false, message: t("period.err.annual") };
  const r = await writeWithEvents.insert(ctx, "periods", c, { section: "periods" });
  return { ok: true, message: t("period.toast.annual", { label: c.label }), undo: signUndo({ kind: "ops", ops: r.undo }) };
}
