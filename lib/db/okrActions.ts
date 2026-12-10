"use server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { keyResults, krContributors, checkIns, objectives, followUps, units } from "@/db/schema";
import { getMemberships } from "./queries";
import { canAddFollowUp, canAccept, canFinish, canDecline } from "@/lib/domain/followUps";
import { after } from "next/server";
import { getCtx } from "./context";
import { sendAskMail } from "./mail";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { canCheckIn } from "@/lib/domain/permissions";
import { weekOf, progress, calcStatus, expectedPct, history, confidenceDrop } from "@/lib/domain/okr";
import { worsened } from "@/lib/domain/notify";
import { notify } from "./notify";
import { periodWeek } from "@/lib/domain/strategy";
import { CHECKIN_STATUSES, FOLLOW_UP_KINDS } from "@/lib/domain/enums";
import type { Ctx } from "./context";
import { krPeriod } from "./periods";
import { isOpen, takesCheckIns } from "@/lib/domain/periods";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const CheckInInput = z.object({
  value: z.coerce.number().finite(),
  /** An override of the calculated status (null = use the calculated one); needs a reason. */
  override: z.enum(CHECKIN_STATUSES).nullable().default(null),
  overrideReason: z.string().trim().max(200).default(""),
  note: z.string().trim().max(280).default(""),
  confidence: z.coerce.number().int().min(1).max(10).nullable().default(null),
  /** Skip this week: value and status stay as they were; the note is the reason. */
  skipped: z.boolean().default(false),
});

/** Check in on a key result for this week: value, status, one sentence. A second check-in in the same week replaces the first. Owner and contributors only. */
export async function checkIn(slug: string, krId: string, input: z.input<typeof CheckInInput>): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const v = CheckInInput.safeParse(input);
  if (!v.success) return { ok: false, message: t("checkin.err.invalid") };
  const [kr] = await db.select().from(keyResults).where(and(eq(keyResults.orgId, ctx.org.id), eq(keyResults.id, krId)));
  if (!kr) return { ok: false, message: t("checkin.err.notFound") };
  const contributorIds = (await db.select({ id: krContributors.personId }).from(krContributors).where(and(eq(krContributors.orgId, ctx.org.id), eq(krContributors.keyResultId, krId)))).map((c) => c.id);
  if (!canCheckIn(ctx.actor, { ownerId: kr.ownerId, contributorIds })) return { ok: false, message: t("checkin.err.notAllowed") };
  const per = await krPeriod(ctx, krId);
  if (!takesCheckIns(per)) return { ok: false, message: t("period.err.checkIn") };
  if (v.data.override && v.data.overrideReason.length < 3) return { ok: false, message: t("checkin.err.overrideReason") };
  const [obj] = await db.select({ unitId: objectives.unitId }).from(objectives).where(eq(objectives.id, kr.objectiveId));
  const week = weekOf(new Date());
  const [existing] = await db.select().from(checkIns).where(and(eq(checkIns.orgId, ctx.org.id), eq(checkIns.keyResultId, krId), eq(checkIns.week, week)));
  if (v.data.skipped && v.data.note.length < 3) return { ok: false, message: t("checkin.err.skipReason") };
  if (!v.data.skipped && v.data.confidence === null) return { ok: false, message: t("checkin.err.confidence") };
  // A skipped week keeps the last value and status (from an earlier week).
  const [last] = v.data.skipped ? await db.select().from(checkIns).where(and(eq(checkIns.orgId, ctx.org.id), eq(checkIns.keyResultId, krId))).orderBy(desc(checkIns.week), desc(checkIns.createdAt)).limit(1) : [];
  const values = v.data.skipped
    ? { value: last?.value ?? kr.startValue, status: last?.status ?? "on_track", confidence: null, skipped: true, note: v.data.note, authorId: ctx.me.id, overrideReason: "" }
    : { value: v.data.value, note: v.data.note, confidence: v.data.confidence, skipped: false, authorId: ctx.me.id,
        status: v.data.override ?? calcStatus({ progress: progress(kr, v.data.value), expected: per ? expectedPct(periodWeek({ start: per.startOn, weeks: per.weeks }, week), per.weeks) : 0, confidence: v.data.confidence }),
        overrideReason: v.data.override ? v.data.overrideReason : "" };
  const meta = { section: "check-in", unitId: obj?.unitId ?? kr.unitId };
  const ops = existing
    ? await writeWithEvents.update(ctx, "checkIns", existing.id, { ...values, createdAt: new Date() }, meta)
    : (await writeWithEvents.insert(ctx, "checkIns", { ...values, keyResultId: krId, week }, meta)).undo;
  if (!v.data.skipped) after(() => checkInAlerts(ctx, kr, obj?.unitId ?? kr.unitId, week));
  return { ok: true, message: t(v.data.skipped ? "checkin.toastSkipped" : "checkin.toast", { title: kr.title }), undo: signUndo({ kind: "ops", ops }) };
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
  if (worsened(prev?.status ?? null, now.status))
    await notify(ctx.org.id, [obj?.ownerId, unit?.leadId, kr.ownerId], "status_change", { title: t("notify.status", { kr: kr.title, status: t(`okr.status.${now.status}`) }), body: all.find((c) => c.id === now.id)?.overrideReason || now.note, link }, ctx.me.id);
}

async function krPeople(ctx: Ctx, krId: string) {
  const [kr] = await db.select().from(keyResults).where(and(eq(keyResults.orgId, ctx.org.id), eq(keyResults.id, krId)));
  if (!kr) return null;
  const contributorIds = (await db.select({ id: krContributors.personId }).from(krContributors).where(and(eq(krContributors.orgId, ctx.org.id), eq(krContributors.keyResultId, krId)))).map((c) => c.id);
  return { ...kr, contributorIds };
}

const FollowUpInput = z.object({
  kind: z.enum(FOLLOW_UP_KINDS),
  text: z.string().trim().min(1).max(200),
  toUnitId: z.string().nullable().default(null),
  dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
}).refine((v) => v.kind === "action" || !!v.toUnitId, { path: ["toUnitId"] });

/** Add an action (owned by me) or an ask to another team on a key result. Owner and contributors only. */
export async function addFollowUp(slug: string, krId: string, input: z.input<typeof FollowUpInput>): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const v = FollowUpInput.safeParse(input);
  if (!v.success) return { ok: false, message: t(v.error.issues.some((i) => i.path[0] === "toUnitId") ? "follow.err.team" : "follow.err.text") };
  const kr = await krPeople(ctx, krId);
  if (!kr) return { ok: false, message: t("checkin.err.notFound") };
  if (!canAddFollowUp(ctx.actor, kr)) return { ok: false, message: t("follow.err.notAllowed") };
  if (!isOpen(await krPeriod(ctx, krId))) return { ok: false, message: t("period.err.closed") };
  if (v.data.toUnitId) {
    const [u] = await db.select({ id: units.id }).from(units).where(and(eq(units.orgId, ctx.org.id), eq(units.id, v.data.toUnitId)));
    if (!u) return { ok: false, message: t("follow.err.team") };
  }
  const { id: newId, undo } = await writeWithEvents.insert(ctx, "followUps", { keyResultId: krId, kind: v.data.kind, text: v.data.text, ownerId: ctx.me.id, toUnitId: v.data.kind === "ask" ? v.data.toUnitId : null, dueOn: v.data.dueOn, status: "open" }, { section: "follow-up", unitId: kr.unitId });
  if (v.data.kind === "ask") {
    after(() => sendAskMail(ctx, newId, "sent"));
    const toUnit = v.data.toUnitId;
    after(async () => {
      const [u] = await db.select({ leadId: units.leadId }).from(units).where(and(eq(units.orgId, ctx.org.id), eq(units.id, toUnit!)));
      await notify(ctx.org.id, [u?.leadId], "ask", { title: t("notify.ask", { who: ctx.me.name, kr: kr.title }), body: v.data.text, link: `follow-up?tab=mine&open=kr:${krId}` }, ctx.me.id);
    });
  }
  return { ok: true, message: t(v.data.kind === "ask" ? "follow.toast.ask" : "follow.toast.action"), undo: signUndo({ kind: "ops", ops: undo }) };
}

/** Accept an ask (someone in the asked team) or mark a follow-up done (see canFinish). */
export async function setFollowUpStatus(slug: string, id: string, status: "accepted" | "done"): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  if (status !== "accepted" && status !== "done") return { ok: false, message: t("follow.err.notAllowed") };
  const [f] = await db.select().from(followUps).where(and(eq(followUps.orgId, ctx.org.id), eq(followUps.id, id)));
  if (!f) return { ok: false, message: t("checkin.err.notFound") };
  const kr = await krPeople(ctx, f.keyResultId);
  const mine = [...new Set([...(await getMemberships(ctx.org.id, ctx.me.id)).map((m) => m.unitId), ...ctx.actor.leadOf])];
  const ok = status === "accepted" ? canAccept(f, mine) : !!kr && canFinish(ctx.actor, f, kr, mine);
  if (!ok) return { ok: false, message: t("follow.err.notAllowed") };
  if (!isOpen(await krPeriod(ctx, f.keyResultId))) return { ok: false, message: t("period.err.closed") };
  const ops = await writeWithEvents.update(ctx, "followUps", id, { status }, { section: "follow-up", unitId: kr?.unitId ?? null });
  if (f.kind === "ask") after(() => sendAskMail(ctx, id, status));
  return { ok: true, message: t(status === "accepted" ? "follow.toast.accepted" : "follow.toast.done", { text: f.text }), undo: signUndo({ kind: "ops", ops }) };
}

/** Decline an ask (someone in the asked team) with a required reason (AC10). The asking key result shows a risk flag; the asker is told. */
export async function declineAsk(slug: string, id: string, reason: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const r = z.string().trim().min(1).max(500).safeParse(reason);
  if (!r.success) return { ok: false, message: t("follow.err.reason") };
  const [f] = await db.select().from(followUps).where(and(eq(followUps.orgId, ctx.org.id), eq(followUps.id, id)));
  if (!f) return { ok: false, message: t("checkin.err.notFound") };
  const mine = [...new Set([...(await getMemberships(ctx.org.id, ctx.me.id)).map((m) => m.unitId), ...ctx.actor.leadOf])];
  if (!canDecline(f, mine)) return { ok: false, message: t("follow.err.notAllowed") };
  if (!isOpen(await krPeriod(ctx, f.keyResultId))) return { ok: false, message: t("period.err.closed") };
  const kr = await krPeople(ctx, f.keyResultId);
  const ops = await writeWithEvents.update(ctx, "followUps", id, { status: "declined", declineReason: r.data }, { section: "follow-up", unitId: kr?.unitId ?? null });
  await notify(ctx.org.id, [f.ownerId, kr?.ownerId], "ask", { title: t("follow.n.declined", { name: ctx.me.name, text: f.text }), body: r.data, link: `home?tab=team&open=kr:${f.keyResultId}` }, ctx.me.id);
  return { ok: true, message: t("follow.toast.declined", { text: f.text }), undo: signUndo({ kind: "ops", ops }) };
}
