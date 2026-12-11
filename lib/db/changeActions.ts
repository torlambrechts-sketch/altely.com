"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { changeRequests } from "@/db/schema";
import { getCtx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { notify } from "./notify";
import { tr, krContext, link, ChangeInput, applyChange, fileChange, describe } from "./changeCore";
import { formatValue } from "@/lib/domain/okr";
import type { Result } from "./actions";

/** F10 change requests during the period (AC12): see fileChange. */
export async function requestChange(slug: string, krId: string, input: z.input<typeof ChangeInput>): Promise<Result> {
  const ctx = await getCtx(slug);
  const r = await fileChange(ctx, krId, input);
  return r.ok ? { ok: true, message: r.message, undo: signUndo({ kind: "ops", ops: r.ops }) } : r;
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
