"use server";
// Shared key results (F3, AC22): teams' shares, their check-ins, and the roll-up into the key result's own check-in.
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { keyResults, objectives, krShares, shareCheckIns, units } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { getMemberships, getPeople } from "./queries";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { checkInWith } from "./checkInCore";
import { canEditObjective } from "@/lib/domain/okrEdit";
import { isoWeek } from "@/lib/domain/okr";
import { canCheckInShare, rollUp, spread, spreadHistory, sharesError } from "@/lib/domain/shares";
import { weekOf, formatValue } from "@/lib/domain/okr";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);

async function krOf(ctx: Ctx, krId: string) {
  const [k] = await db.select().from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, ctx.org.id), eq(keyResults.id, krId)));
  if (!k) return null;
  const [o] = await db.select({ unitId: objectives.unitId, ownerId: objectives.ownerId }).from(objectives).where(eq(objectives.id, k.objectiveId));
  return { kr: k, canEdit: !!o && canEditObjective(ctx.actor, o) };
}
async function latestOf(shareIds: string[]) {
  if (!shareIds.length) return [];
  return db.select().from(shareCheckIns).where(inArray(shareCheckIns.shareId, shareIds)).orderBy(desc(shareCheckIns.week), desc(shareCheckIns.createdAt));
}

export type ShareView = { id: string; unitId: string; unitName: string; target: number; targetText: string; value: number | null; valueText: string; confidence: number | null; note: string; by: string | null; canCheckIn: boolean };

/** The shares of a key result for its side window: each team's target, latest value and confidence, the roll-up and the spread. */
export async function sharesOf(slug: string, krId: string): Promise<{ shares: ShareView[]; total: string; spread: { low: number; high: number } | null; history: { label: string; low: number; high: number }[]; canEdit: boolean; units: { value: string; label: string }[] }> {
  const ctx = await getCtx(slug);
  const k = await krOf(ctx, krId);
  if (!k) return { shares: [], total: "", spread: null, history: [], canEdit: false, units: [] };
  const [rows, us, mine, people] = await Promise.all([
    db.select().from(krShares).where(and(eq(krShares.orgId, ctx.org.id), eq(krShares.keyResultId, krId))),
    db.select({ id: units.id, name: units.name }).from(units).where(eq(units.orgId, ctx.org.id)),
    getMemberships(ctx.org.id, ctx.me.id), getPeople(ctx.org.id),
  ]);
  const cis = await latestOf(rows.map((r) => r.id));
  const memberOf = mine.map((m) => m.unitId);
  const shares = rows.map((r) => {
    const c = cis.find((x) => x.shareId === r.id);
    return { id: r.id, unitId: r.unitId, unitName: us.find((u) => u.id === r.unitId)?.name ?? "", target: r.target, targetText: formatValue(r.target, k.kr.format),
      value: c?.value ?? null, valueText: c ? formatValue(c.value, k.kr.format) : "—", confidence: c?.confidence ?? null, note: c?.note ?? "", by: people.find((p) => p.id === c?.authorId)?.name ?? null,
      canCheckIn: !ctx.actor.viewer && canCheckInShare(ctx.actor, r, k.kr.ownerId, memberOf) };
  }).sort((a, b) => a.unitName.localeCompare(b.unitName));
  return { shares, total: formatValue(rollUp(shares), k.kr.format), spread: spread(shares), history: spreadHistory(cis).map((h) => ({ label: `W${isoWeek(h.week)}`, low: h.low, high: h.high })), canEdit: k.canEdit && !ctx.actor.viewer, units: us.map((u) => ({ value: u.id, label: u.name })).sort((a, b) => a.label.localeCompare(b.label)) };
}

const SharesInput = z.array(z.object({ unitId: z.string().min(1).max(64), target: z.coerce.number().finite() })).max(12);

/** Set the teams sharing a key result and their targets (whoever may edit its objective). Removed shares lose their check-ins; Undo brings them back. */
export async function setShares(slug: string, krId: string, input: z.input<typeof SharesInput>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const k = await krOf(ctx, krId); if (!k?.canEdit) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const v = SharesInput.safeParse(input); if (!v.success) return { ok: false, message: t("share.err.target") };
  const e = sharesError(v.data); if (e) return { ok: false, message: t(e) };
  const us = await db.select({ id: units.id }).from(units).where(eq(units.orgId, ctx.org.id));
  if (v.data.some((s) => !us.some((u) => u.id === s.unitId))) return { ok: false, message: t("okrEdit.err.invalid") };
  const old = await db.select().from(krShares).where(and(eq(krShares.orgId, ctx.org.id), eq(krShares.keyResultId, krId)));
  const ops: unknown[] = [];
  for (const o of old.filter((o) => !v.data.some((s) => s.unitId === o.unitId))) {
    const cis = await db.select().from(shareCheckIns).where(eq(shareCheckIns.shareId, o.id));
    ops.push(...(await writeWithEvents.remove(ctx, "krShares", o.id, cis.length ? [{ table: "shareCheckIns" as const, rows: cis }] : [], { section: "okrs" })));
  }
  for (const s of v.data) {
    const o = old.find((x) => x.unitId === s.unitId);
    if (o && o.target !== s.target) ops.push(...(await writeWithEvents.update(ctx, "krShares", o.id, { target: s.target }, { section: "okrs" })));
    if (!o) ops.push(...(await writeWithEvents.insert(ctx, "krShares", { keyResultId: krId, unitId: s.unitId, target: s.target }, { section: "okrs" })).undo);
  }
  return { ok: true, message: t("share.toast.saved", { n: v.data.length, title: k.kr.title }), undo: signUndo({ kind: "ops", ops: ops as never[] }) };
}

const ShareCheckIn = z.object({ value: z.coerce.number().finite(), confidence: z.coerce.number().int().min(1).max(10), note: z.string().trim().max(280).default("") });

/** A team checks in its share; the key result gets this week's roll-up (sum of shares, lowest confidence). One toast, one Undo for both. */
export async function shareCheckIn(slug: string, shareId: string, input: z.input<typeof ShareCheckIn>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = ShareCheckIn.safeParse(input); if (!v.success) return { ok: false, message: t("checkin.err.invalid") };
  const [sh] = await db.select().from(krShares).where(and(eq(krShares.orgId, ctx.org.id), eq(krShares.id, shareId)));
  if (!sh) return { ok: false, message: t("checkin.err.notFound") };
  const k = await krOf(ctx, sh.keyResultId); if (!k) return { ok: false, message: t("checkin.err.notFound") };
  const memberOf = (await getMemberships(ctx.org.id, ctx.me.id)).map((m) => m.unitId);
  if (ctx.actor.viewer || !canCheckInShare(ctx.actor, sh, k.kr.ownerId, memberOf)) return { ok: false, message: t("checkin.err.notAllowed") };
  const week = weekOf(new Date());
  const [same] = await db.select().from(shareCheckIns).where(and(eq(shareCheckIns.shareId, sh.id), eq(shareCheckIns.week, week)));
  const values = { value: v.data.value, confidence: v.data.confidence, note: v.data.note, authorId: ctx.me.id };
  const ops: unknown[] = same ? await writeWithEvents.update(ctx, "shareCheckIns", same.id, { ...values, createdAt: new Date() }, { section: "check-in" })
    : (await writeWithEvents.insert(ctx, "shareCheckIns", { ...values, shareId: sh.id, week }, { section: "check-in" })).undo;
  // Roll-up: the key result's value is the sum of the shares; its confidence the lowest (never averaged).
  const all = await db.select().from(krShares).where(eq(krShares.keyResultId, sh.keyResultId));
  const cis = await latestOf(all.map((x) => x.id));
  const latest = all.map((x) => { const c = cis.find((y) => y.shareId === x.id); return { value: c?.value ?? null, confidence: c?.confidence ?? null }; });
  const sp = spread(latest);
  const r = await checkInWith(ctx, sh.keyResultId, { value: rollUp(latest), confidence: sp?.low ?? v.data.confidence, note: t("share.rollUpNote", { n: all.length }) }, { rollUp: true });
  if (!r.ok) return r;
  ops.push(...(r.ops ?? []));
  return { ok: true, message: t("share.toast.checkIn", { title: k.kr.title }), undo: signUndo({ kind: "ops", ops: ops as never[] }) };
}
