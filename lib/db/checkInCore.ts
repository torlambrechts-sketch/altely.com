import "server-only";
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { after } from "next/server";
import { db } from "@/db/client";
import { keyResults, krContributors, checkIns, objectives, units, follows } from "@/db/schema";
import type { Ctx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { notify } from "./notify";
import { dispatch } from "./integrations";
import { krPeriod } from "./periods";
import { canCheckIn } from "@/lib/domain/permissions";
import { weekOf, progress, calcStatus, history, confidenceDrop } from "@/lib/domain/okr";
import { worsened } from "@/lib/domain/notify";
import { krExpectedPct } from "@/lib/domain/strategy";
import { CHECKIN_STATUSES } from "@/lib/domain/enums";
import { takesCheckIns } from "@/lib/domain/periods";
import { backdateError } from "@/lib/domain/checkins";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

/** The check-in itself, for a server action (signed-in person) or the public API (the API key's person). */
export const CheckInInput = z.object({
  value: z.coerce.number().finite(),
  /** An override of the calculated status (null = use the calculated one); needs a reason. */
  override: z.enum(CHECKIN_STATUSES).nullable().default(null),
  overrideReason: z.string().trim().max(200).default(""),
  note: z.string().trim().max(280).default(""),
  confidence: z.coerce.number().int().min(1).max(10).nullable().default(null),
  /** Skip this week: value and status stay as they were; the note is the reason. */
  skipped: z.boolean().default(false),
  /** Back-dated check-in (AC6): the day it counts for, up to 14 days back. Null = today. */
  effectiveOn: z.string().nullable().default(null),
});

/**
 * Check in on a key result for this week: value, status, one sentence. Owner and contributors only.
 * Check-ins are append-only (spec, business rules): a second one for the same week is a new row with the "correction" source,
 * and the latest one counts. Nobody's check-in is overwritten (AC20); Undo removes only the new row.
 */
export async function checkInWith(ctx: Ctx, krId: string, input: z.input<typeof CheckInInput>, opts: { rollUp?: boolean } = {}): Promise<Result & { ops?: unknown[]; last?: number | null; value?: number }> {
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const v = CheckInInput.safeParse(input);
  if (!v.success) return { ok: false, message: t("checkin.err.invalid") };
  const [kr] = await db.select().from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, ctx.org.id), eq(keyResults.id, krId)));
  if (!kr) return { ok: false, message: t("checkin.err.notFound") };
  const contributorIds = (await db.select({ id: krContributors.personId }).from(krContributors).where(and(eq(krContributors.orgId, ctx.org.id), eq(krContributors.keyResultId, krId)))).map((c) => c.id);
  // A shared key result's roll-up is written for the team that checked in its share (permission checked on the share).
  const [obj] = await db.select({ unitId: objectives.unitId }).from(objectives).where(eq(objectives.id, kr.objectiveId));
  if (!opts.rollUp && !canCheckIn(ctx.actor, { ownerId: kr.ownerId, contributorIds, unitId: obj?.unitId ?? kr.unitId })) return { ok: false, message: t("checkin.err.notAllowed") };
  const per = await krPeriod(ctx, krId);
  if (!takesCheckIns(per)) return { ok: false, message: t("period.err.checkIn") };
  if (v.data.override && v.data.overrideReason.length < 3) return { ok: false, message: t("checkin.err.overrideReason") };
  const today = new Date();
  const back = v.data.effectiveOn && v.data.effectiveOn !== today.toISOString().slice(0, 10) ? v.data.effectiveOn : null;
  if (back) { const e = backdateError(back, today); if (e) return { ok: false, message: t(e) }; }
  const week = weekOf(back ? new Date(`${back}T00:00:00Z`) : today);
  const [existing] = await db.select().from(checkIns).where(and(eq(checkIns.orgId, ctx.org.id), eq(checkIns.keyResultId, krId), eq(checkIns.week, week)));
  if (v.data.skipped && v.data.note.length < 3) return { ok: false, message: t("checkin.err.skipReason") };
  if (!v.data.skipped && v.data.confidence === null) return { ok: false, message: t("checkin.err.confidence") };
  // A skipped week keeps the last value and status (from an earlier week).
  const [last] = await db.select().from(checkIns).where(and(eq(checkIns.orgId, ctx.org.id), eq(checkIns.keyResultId, krId))).orderBy(desc(checkIns.week), desc(checkIns.createdAt)).limit(1);
  const values = v.data.skipped
    ? { value: last?.value ?? kr.startValue, status: last?.status ?? "on_track", confidence: null, skipped: true, note: v.data.note, authorId: ctx.me.id, overrideReason: "", effectiveOn: back }
    : { value: v.data.value, effectiveOn: back, note: v.data.note, confidence: v.data.confidence, skipped: false, authorId: ctx.me.id,
        status: v.data.override ?? calcStatus({ progress: progress(kr, v.data.value), expected: per ? krExpectedPct({ start: per.startOn, weeks: per.weeks }, week, kr.dueOn) : 0, confidence: v.data.confidence }, ctx.org.settings?.thresholds),
        overrideReason: v.data.override ? v.data.overrideReason : "" };
  const meta = { section: "check-in", unitId: obj?.unitId ?? kr.unitId };
  const ops = (await writeWithEvents.insert(existing && (ctx.source ?? "web") === "web" ? { ...ctx, source: "correction" } : ctx, "checkIns", { ...values, keyResultId: krId, week }, meta)).undo;
  if (!v.data.skipped && !back) after(() => checkInAlerts(ctx, kr, obj?.unitId ?? kr.unitId, week));
  after(() => dispatch(ctx, "checkin.created", { keyResult: { id: kr.id, title: kr.title }, value: values.value, status: values.status, confidence: values.confidence, skipped: values.skipped, note: values.note, week, by: ctx.me.name }));
  return { ok: true, message: t(v.data.skipped ? "checkin.toastSkipped" : back ? "checkin.toastBack" : "checkin.toast", { title: kr.title, date: back ?? "" }), undo: signUndo({ kind: "ops", ops }), ops, last: last?.value ?? null, value: values.value };
}

/** After a check-in: tell the team lead about a confidence drop (3+ points), and the objective owner and lead when the status got worse. */
async function checkInAlerts(ctx: Ctx, kr: typeof keyResults.$inferSelect, unitId: string, week: string) {
  const all = (await db.select().from(checkIns).where(and(eq(checkIns.orgId, ctx.org.id), eq(checkIns.keyResultId, kr.id))))
    .map((c) => ({ ...c, confidence: c.confidence, skipped: c.skipped }));
  const [now, ...earlier] = history(kr.id, all, week);
  if (!now) return;
  const prev = earlier.find((c) => !c.skipped) ?? null;
  const [[unit], [obj]] = await Promise.all([
    db.select({ leadId: units.leadId }).from(units).where(and(eq(units.orgId, ctx.org.id), eq(units.id, unitId))),
    db.select({ ownerId: objectives.ownerId }).from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.id, kr.objectiveId))),
  ]);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const link = `home?tab=team&open=kr:${kr.id}`;
  if (confidenceDrop(kr.id, all, week))
    await notify(ctx.org.id, [unit?.leadId], "confidence_drop", { title: t("notify.confidenceDrop", { kr: kr.title, from: prev?.confidence ?? "", to: now.confidence ?? "" }), body: now.note, link }, ctx.me.id);
  if (worsened(prev?.status ?? null, now.status)) {
    await dispatch(ctx, "status.worsened", { keyResult: { id: kr.id, title: kr.title }, from: prev?.status ?? null, to: now.status, note: now.note, by: ctx.me.name });
    // F12: the objective owner, the team lead, the key result owner and the objective's followers.
    const followers = (await db.select({ id: follows.personId }).from(follows).where(and(eq(follows.orgId, ctx.org.id), eq(follows.objectiveId, kr.objectiveId)))).map((f) => f.id);
    await notify(ctx.org.id, [...new Set([obj?.ownerId, unit?.leadId, kr.ownerId, ...followers])], "status_change", { title: t("notify.status", { kr: kr.title, status: t(`okr.status.${now.status}`) }), body: all.find((c) => c.id === now.id)?.overrideReason || now.note, link }, ctx.me.id);
  }
}

