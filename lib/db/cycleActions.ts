"use server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { orgs } from "@/db/schema";
import { getCtx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents, logSettings, type UndoOp } from "./writeWithEvents";
import { getPeriods } from "./periods";
import { canManageOrg } from "@/lib/domain/permissions";
import { cycleError, checkInDayOf, timeZoneOf, isTimeZone, nextStartError } from "@/lib/domain/cycle";
import { OBJECTIVE_TERMS, KR_TERMS } from "@/lib/domain/terms";
import { fill } from "@/lib/domain/format";
import { limitsError, TARGET_APPROVALS, type TargetApproval } from "@/lib/domain/limits";
import type { Result } from "./actions";

const CycleInput = z.object({ checkInDay: z.coerce.number().int(), weeks: z.coerce.number().int().nullable(), timeZone: z.string().refine(isTimeZone).optional(), startOn: z.string().max(10).optional() });

/** Settings › OKRs › Cycle (F1): the check-in day and the length of the next period (4–26 weeks; later periods follow it). Admins only; Undo. */
export async function saveCycle(slug: string, input: z.input<typeof CycleInput>): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  if (!canManageOrg(ctx.actor)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const v = CycleInput.safeParse(input);
  if (!v.success) return { ok: false, message: t("cycle.err.weeks") };
  const err = cycleError(v.data); if (err) return { ok: false, message: t(err) };
  const [o] = await db.select({ settings: orgs.settings }).from(orgs).where(eq(orgs.id, ctx.org.id));
  const before = o?.settings ?? {};
  let ops: UndoOp[] = [];
  const ps = await getPeriods(ctx.org.id);
  const next = ps.find((p) => p.state === "next");
  // F1: the admin sets the next period's dates (start and length).
  const startOn = next && v.data.startOn && v.data.startOn !== next.startOn ? v.data.startOn : null;
  if (startOn) { const e = nextStartError(startOn, ps.find((p) => p.state === "current") ?? null); if (e) return { ok: false, message: t(e) }; }
  const patch = { ...(next && v.data.weeks !== null && v.data.weeks !== next.weeks ? { weeks: v.data.weeks } : {}), ...(startOn ? { startOn } : {}) };
  if (next && Object.keys(patch).length) ops = await writeWithEvents.update(ctx, "periods", next.id, patch, { section: "periods" });
  const tz = v.data.timeZone ?? timeZoneOf(before);
  if (checkInDayOf(before) !== v.data.checkInDay || timeZoneOf(before) !== tz) {
    const after = { ...before, checkInDay: v.data.checkInDay, timeZone: tz };
    await db.update(orgs).set({ settings: after, updatedAt: new Date() }).where(eq(orgs.id, ctx.org.id));
    await logSettings(ctx, before, after);
  }
  return { ok: true, message: t("cycle.toast"), undo: signUndo({ kind: "cycle", settings: before, ops }) };
}

const WordingInput = z.object({ objective: z.enum(OBJECTIVE_TERMS), keyResult: z.enum(KR_TERMS), risk: z.coerce.number().int().min(1).max(50), off: z.coerce.number().int().min(2).max(90) });

/** Settings › OKRs › Wording and status (F19, F7): what objectives and key results are called, and how far behind expected progress a key result turns at risk / off track. Admins; Undo. */
export async function saveWording(slug: string, input: z.input<typeof WordingInput>): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  if (!canManageOrg(ctx.actor)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const v = WordingInput.safeParse(input);
  if (!v.success || v.data.off <= v.data.risk) return { ok: false, message: t("wording.err") };
  const [o] = await db.select({ settings: orgs.settings }).from(orgs).where(eq(orgs.id, ctx.org.id));
  const before = o?.settings ?? {};
  const after = { ...before, terms: { objective: v.data.objective, keyResult: v.data.keyResult }, thresholds: { risk: v.data.risk, off: v.data.off } };
  await db.update(orgs).set({ settings: after, updatedAt: new Date() }).where(eq(orgs.id, ctx.org.id));
  await logSettings(ctx, before, after);
  return { ok: true, message: t("wording.toast"), undo: signUndo({ kind: "cycle", settings: before, ops: [] }) };
}

const LimitsInput = z.object({ objectives: z.coerce.number().int(), krsMax: z.coerce.number().int(), hardCap: z.coerce.number().int().nullable(), targetApproval: z.enum(TARGET_APPROVALS as [TargetApproval, ...TargetApproval[]]), tags: z.array(z.string().trim().min(1).max(24)).max(40).default([]), okrHours: z.coerce.number().int().default(8), reviewer: z.enum(["lead", "ceo", "both"]).default("both"), reviewRule: z.enum(["any", "all"]).default("any") });

/** Settings › OKRs › Limits and approvals (P13): soft limits (warnings), the optional hard cap and which target changes need approval. Admins; Undo. */
export async function saveLimits(slug: string, input: z.input<typeof LimitsInput>): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  if (!canManageOrg(ctx.actor)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const v = LimitsInput.safeParse(input);
  if (!v.success) return { ok: false, message: t("limits.err.range") };
  const err = limitsError(v.data); if (err) return { ok: false, message: t(err) };
  const [o] = await db.select({ settings: orgs.settings }).from(orgs).where(eq(orgs.id, ctx.org.id));
  const before = o?.settings ?? {};
  const after = { ...before, limits: v.data };
  await db.update(orgs).set({ settings: after, updatedAt: new Date() }).where(eq(orgs.id, ctx.org.id));
  await logSettings(ctx, before, after);
  return { ok: true, message: t("limits.toast"), undo: signUndo({ kind: "cycle", settings: before, ops: [] }) };
}

const RulesInput = z.object({ supportsRequired: z.boolean(), membersCreate: z.boolean(), reminders: z.boolean(), missed: z.boolean(), digest: z.boolean() });

/** Settings › OKRs › Rules, permissions and notifications (P13). Admins; Undo. */
export async function saveRules(slug: string, input: z.input<typeof RulesInput>): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  if (!canManageOrg(ctx.actor)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const v = RulesInput.safeParse(input);
  if (!v.success) return { ok: false, message: t("rules.err") };
  const [o] = await db.select({ settings: orgs.settings }).from(orgs).where(eq(orgs.id, ctx.org.id));
  const before = o?.settings ?? {};
  const after = { ...before, rules: v.data };
  await db.update(orgs).set({ settings: after, updatedAt: new Date() }).where(eq(orgs.id, ctx.org.id));
  await logSettings(ctx, before, after);
  return { ok: true, message: t("rules.toast"), undo: signUndo({ kind: "cycle", settings: before, ops: [] }) };
}
