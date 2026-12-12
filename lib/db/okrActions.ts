"use server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { keyResults, krContributors, followUps, units } from "@/db/schema";
import { getMemberships } from "./queries";
import { followUpItems } from "./followUpSource";
import { canAddFollowUp, canAccept, canFinish, canDecline } from "@/lib/domain/followUps";
import { after } from "next/server";
import { getCtx } from "./context";
import { checkInWith, CheckInInput } from "./checkInCore";
import { healthWith } from "./healthCore";
import { sendAskMail } from "./mail";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { notify } from "./notify";
import { FOLLOW_UP_KINDS } from "@/lib/domain/enums";
import type { Ctx } from "./context";
import { krPeriod } from "./periods";
import { isOpen } from "@/lib/domain/periods";
import { fill } from "@/lib/domain/format";
import { submitSummary } from "@/lib/domain/checkins";
import type { Result } from "./actions";

/** Check in on a key result for this week (see checkInWith). */
export async function checkIn(slug: string, krId: string, input: z.input<typeof CheckInInput>): Promise<Result> {
  return checkInWith(await getCtx(slug), krId, input);
}

/** One row of Submit all: a check-in (value, confidence, note, optional status override with reason) or a skip with a reason (P4). */
const AllInput = z.array(CheckInInput.omit({ effectiveOn: true }).extend({ krId: z.string().min(1).max(64) })).max(50);

/** Submit all (AC5): one check-in per row in one action, one toast and one Undo for all of them. Stops at the first row that fails. */
export async function checkInAll(slug: string, rows: z.input<typeof AllInput>, health: { id: string; value: number }[] = []): Promise<Result & { failedKrId?: string }> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const v = AllInput.safeParse(rows); if (!v.success) return { ok: false, message: t("checkin.err.invalid") };
  const h = z.array(z.object({ id: z.string().min(1).max(64), value: z.coerce.number().finite() })).max(8).safeParse(health); if (!h.success) return { ok: false, message: t("health.err.number") };
  if (!v.data.length && !h.data.length) return { ok: false, message: t("checkin.err.none") };
  const ops: unknown[] = []; const done: { value: number; last: number | null }[] = [];
  for (const r of v.data) {
    const x = await checkInWith(ctx, r.krId, { value: r.value, confidence: r.skipped ? null : r.confidence, note: r.note, skipped: r.skipped, override: r.skipped ? null : r.override, overrideReason: r.overrideReason });
    if (!x.ok) return { ok: false, failedKrId: r.krId, message: x.message, ...(ops.length ? { undo: signUndo({ kind: "ops", ops }) } : {}) };
    ops.push(...(x.ops ?? [])); if (!r.skipped) done.push({ value: x.value ?? r.value, last: x.last ?? null });
  }
  // F16: health metric values on the same form, in the same Undo.
  for (const m of h.data) {
    const x = await healthWith(ctx, m.id, m.value);
    if (!x) return { ok: false, message: t("okrEdit.err.notAllowed"), ...(ops.length ? { undo: signUndo({ kind: "ops", ops }) } : {}) };
    ops.push(...x.ops);
  }
  const s = submitSummary(done);
  const skipped = v.data.filter((r) => r.skipped).length;
  return { ok: true, message: t("checkin.toastAll", { n: s.updated, same: s.same }) + (skipped ? t("checkin.toastAllSkipped", { n: skipped }) : "") + (h.data.length ? t("checkin.toastAllHealth", { n: h.data.length }) : ""), undo: signUndo({ kind: "ops", ops }) };
}

async function krPeople(ctx: Ctx, krId: string) {
  const [kr] = await db.select().from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, ctx.org.id), eq(keyResults.id, krId)));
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
  // AC67: an action is a task on the key result now; asks stay follow-ups until help requests (slice 62).
  const { id: newId, undo } = v.data.kind === "action"
    ? await writeWithEvents.insert(ctx, "tasks", { keyResultId: krId, title: v.data.text, ownerId: ctx.me.id, dueOn: v.data.dueOn, status: "todo" }, { section: "tasks", unitId: kr.unitId })
    : await writeWithEvents.insert(ctx, "followUps", { keyResultId: krId, kind: "ask", text: v.data.text, ownerId: ctx.me.id, toUnitId: v.data.toUnitId, dueOn: v.data.dueOn, status: "open" }, { section: "follow-up", unitId: kr.unitId });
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
  const [f] = (await followUpItems(ctx.org.id)).filter((x) => x.id === id);
  if (!f) return { ok: false, message: t("checkin.err.notFound") };
  const kr = await krPeople(ctx, f.keyResultId);
  const mine = [...new Set([...(await getMemberships(ctx.org.id, ctx.me.id)).map((m) => m.unitId), ...ctx.actor.leadOf])];
  const ok = status === "accepted" ? canAccept(f, mine) : !!kr && canFinish(ctx.actor, f, kr, mine);
  if (!ok) return { ok: false, message: t("follow.err.notAllowed") };
  if (!isOpen(await krPeriod(ctx, f.keyResultId))) return { ok: false, message: t("period.err.closed") };
  const ops = f.kind === "action"
    ? await writeWithEvents.update(ctx, "tasks", id, { status: "done" }, { section: "tasks", unitId: kr?.unitId ?? null })
    : await writeWithEvents.update(ctx, "followUps", id, { status }, { section: "follow-up", unitId: kr?.unitId ?? null });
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
