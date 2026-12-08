"use server";
import { signUndo } from "./undoToken";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { planVersions, keyResults, initiatives, objectives, events, checkIns, decisions } from "@/db/schema";
import { takePlanSnapshot, restorePlanSnapshot } from "@/db/snapshot";
import { getCtx, type Ctx } from "./context";
import { getCompanyFoundation, getLivePlan, recordPlanProgress } from "./strategy";
import { writeWithEvents, TABLES as writeTables, type TableName, type UndoOp } from "./writeWithEvents";
import { canEditPlanItem, canEditStrategy } from "@/lib/domain/permissions";
import { fill } from "@/lib/domain/format";
import { calculatedInitiativeStatus, initiativeTone, krProgress, rollupStatus } from "@/lib/domain/progress";
import { iniStatusFor } from "@/lib/domain/checkins";
import { asOfDate } from "@/lib/domain/heatmap";
import type { Status } from "@/lib/domain/enums";
import { STATUSES, INITIATIVE_STATUSES, FOUNDATION_SECTIONS, PLAN_STAGES } from "@/lib/domain/enums";
import type { Result } from "./actions";
import { setFramework } from "./framework";

const num = z.coerce.number();
const text = z.string().trim();
const id = z.string().nullable();
const SCHEMAS = {
  pillars: z.object({ name: text.min(1), description: text, ownerId: id }).partial(),
  objectives: z.object({ name: text.min(1), ownerId: id, pillarId: id, supportsId: id, runTheBusiness: z.boolean(), due: id, stage: z.enum(PLAN_STAGES).nullable() }).partial(),
  keyResults: z.object({ name: text.min(1), ownerId: id, baseline: num, current: num, target: num, unitLabel: text, status: z.enum(STATUSES), objectiveId: z.string(), stage: z.enum(PLAN_STAGES).nullable() }).partial(),
  initiatives: z.object({ name: text.min(1), ownerId: id, status: z.enum(INITIATIVE_STATUSES), progress: z.coerce.number().int().min(0).max(100), objectiveId: z.string(), start: id, due: id, overrideReason: z.string().trim().nullable(), keyResultId: id, stage: z.enum(PLAN_STAGES).nullable() }).partial(),
} as const;
export type PlanTable = keyof typeof SCHEMAS;

/** Success: record this week's plan progress (Plan overview line), then the toast with Undo. */
const ok = async (ctx: Ctx, slug: string, key: string, vars: Record<string, string | number>, undo: UndoOp[]): Promise<Result> => {
  await recordPlanProgress(ctx);
  return { ok: true, message: fill(ctx.t[key] ?? key, vars), undo: undo.length ? signUndo({ kind: "ops", ops: undo }) : undefined };
};
const fail = (ctx: Ctx, key: string): Result => ({ ok: false, message: ctx.t[key] ?? key });

async function itemOwner(ctx: Ctx, table: PlanTable, itemId: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const t = { pillars: null, objectives, keyResults, initiatives }[table] as any;
  if (!t) return null;
  const [r] = await db.select().from(t).where(and(eq(t.orgId, ctx.org.id), eq(t.id, itemId)));
  return r as { ownerId: string | null; unitId?: string | null; name: string } | undefined;
}
async function mayEdit(ctx: Ctx, table: PlanTable, itemId?: string) {
  if (canEditStrategy(ctx.actor)) return true;
  if (table === "pillars" || !itemId) return false;
  const r = await itemOwner(ctx, table, itemId);
  return !!r && canEditPlanItem(ctx.actor, r);
}

export async function updatePlanItem(slug: string, table: PlanTable, itemId: string, patch: Record<string, unknown>): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!(await mayEdit(ctx, table, itemId))) return fail(ctx, "err.notAllowed");
  const v = SCHEMAS[table].safeParse(patch);
  if (!v.success) return fail(ctx, "err.invalid");
  if (table === "initiatives") {
    const bad = await checkOverride(itemId, v.data as InitiativePatch);
    if (bad) return fail(ctx, bad);
  }
  const undo = await writeWithEvents.update(ctx, table, itemId, v.data);
  const name = (v.data as { name?: string }).name ?? (await itemOwner(ctx, table, itemId))?.name ?? "";
  return ok(ctx, slug, "plan.toast.saved", { name }, undo);
}

type InitiativePatch = { status?: (typeof INITIATIVE_STATUSES)[number]; progress?: number; start?: string | null; due?: string | null; overrideReason?: string | null };

/** Initiative status is calculated; setting a different one is an override that needs a reason (cleared when it matches again). */
async function checkOverride(itemId: string | null, p: InitiativePatch): Promise<string | null> {
  const [cur] = itemId ? await db.select().from(initiatives).where(eq(initiatives.id, itemId)) : [];
  const merged = { progress: p.progress ?? cur?.progress ?? 0, start: p.start !== undefined ? p.start : cur?.start ?? null, due: p.due !== undefined ? p.due : cur?.due ?? null };
  const status = p.status ?? cur?.status;
  if (!status) return null;
  if (cur && (p.status === undefined || p.status === cur.status)) { if (p.overrideReason === null || p.overrideReason === "") delete p.overrideReason; return null; }
  if (status === calculatedInitiativeStatus(merged)) { p.overrideReason = null; return null; }
  if (!p.overrideReason?.trim()) return "plan.err.overrideReason";
  return null;
}

export async function addPlanItem(slug: string, table: PlanTable, values: Record<string, unknown>): Promise<Result> {
  const ctx = await getCtx(slug);
  const parent = (values as { objectiveId?: string }).objectiveId;
  if (!canEditStrategy(ctx.actor) && !(parent && (await mayEdit(ctx, "objectives", parent)))) return fail(ctx, "err.notAllowed");
  const v = SCHEMAS[table].safeParse(values);
  if (!v.success || !(v.data as { name?: string }).name) return fail(ctx, "err.nameRequired");
  if (table === "initiatives") {
    const bad = await checkOverride(null, v.data as InitiativePatch);
    if (bad) return fail(ctx, bad);
  }
  const { undo } = await writeWithEvents.insert(ctx, table, { ...v.data, sort: 999 });
  return ok(ctx, slug, "plan.toast.added", { name: (v.data as { name: string }).name }, undo);
}

export async function deletePlanItem(slug: string, table: PlanTable, itemId: string): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!(await mayEdit(ctx, table, itemId))) return fail(ctx, "err.notAllowed");
  const name = (await itemOwner(ctx, table, itemId))?.name ?? "";
  const cascade: { table: TableName; rows: (Record<string, unknown> & { id: string })[] }[] = [];
  if (table === "objectives") {
    cascade.push({ table: "keyResults", rows: await db.select().from(keyResults).where(eq(keyResults.objectiveId, itemId)) });
    cascade.push({ table: "initiatives", rows: await db.select().from(initiatives).where(eq(initiatives.objectiveId, itemId)) });
  }
  const undo = await writeWithEvents.remove(ctx, table, itemId, cascade);
  return ok(ctx, slug, "plan.toast.deleted", { name }, undo);
}

/** Delete a pillar after moving its objectives to another pillar. */
export async function deletePillar(slug: string, pillarId: string, moveTo: string | null): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!canEditStrategy(ctx.actor)) return fail(ctx, "err.notAllowed");
  const objs = await db.select({ id: objectives.id }).from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.pillarId, pillarId)));
  const undo: UndoOp[] = [];
  for (const o of objs) undo.push(...(await writeWithEvents.update(ctx, "objectives", o.id, { pillarId: moveTo }, { section: "pillars" })));
  const [p] = await db.select().from(writeTables.pillars).where(eq(writeTables.pillars.id, pillarId));
  undo.unshift(...(await writeWithEvents.remove(ctx, "pillars", pillarId, [], { section: "pillars" })));
  return ok(ctx, slug, "plan.toast.pillarDeleted", { name: p?.name ?? "", n: objs.length }, undo);
}

export async function publishPlan(slug: string): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!canEditStrategy(ctx.actor)) return fail(ctx, "err.notAllowed");
  const live = await getLivePlan(ctx);
  const version = (live?.version ?? 0) + 1;
  const snap = await takePlanSnapshot(db, ctx.org.id);
  if (live) await db.update(planVersions).set({ status: "archived" }).where(eq(planVersions.id, live.id));
  await db.insert(planVersions).values({ orgId: ctx.org.id, version, status: "live", snapshot: snap, publishedBy: ctx.me.id, createdBy: ctx.me.id });
  await db.insert(events).values({ orgId: ctx.org.id, entityType: "plan", entityId: ctx.org.id, actorId: ctx.me.id, kind: "published", version });
  return { ok: true, message: fill(ctx.t["plan.toast.published"] ?? "", { v: version }), undo: signUndo({ kind: "unpublish", version }) };
}

export async function discardDraft(slug: string): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!canEditStrategy(ctx.actor)) return fail(ctx, "err.notAllowed");
  const live = await getLivePlan(ctx);
  if (!live) return fail(ctx, "err.invalid");
  const draft = await takePlanSnapshot(db, ctx.org.id);
  await restorePlanSnapshot(db, ctx.org.id, live.snapshot as never);
  await db.insert(events).values({ orgId: ctx.org.id, entityType: "plan", entityId: ctx.org.id, actorId: ctx.me.id, kind: "discarded", version: live.version + 1 });
  return { ok: true, message: ctx.t["plan.toast.discarded"] ?? "", undo: signUndo({ kind: "restore-draft", snapshot: draft }) };
}

const FoundationPatch = z.object({ title: text.min(1), purpose: text, vision: text, mission: text }).partial();

export async function saveFoundation(slug: string, patch: Record<string, unknown>): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!canEditStrategy(ctx.actor)) return fail(ctx, "err.notAllowed");
  const f = await getCompanyFoundation(ctx);
  const v = FoundationPatch.safeParse(patch);
  if (!f || !v.success) return fail(ctx, "err.invalid");
  const undo = await writeWithEvents.update(ctx, "foundations", f.id, v.data, { section: "overview" });
  return ok(ctx, slug, "fnd.toast.saved", {}, undo);
}

const ItemInput = z.object({ id: z.string().optional(), key: text, text: text.default(""), value: text.default("") });

/** Replace the rows of one foundation section: edits, additions and removals are each logged. */
export async function saveFoundationItems(slug: string, section: (typeof FOUNDATION_SECTIONS)[number], items: z.input<typeof ItemInput>[]): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!canEditStrategy(ctx.actor)) return fail(ctx, "err.notAllowed");
  const f = await getCompanyFoundation(ctx);
  const parsed = z.array(ItemInput).safeParse(items.filter((i) => i.key?.trim() || i.text?.trim()));
  if (!f || !parsed.success) return fail(ctx, "err.invalid");
  const current = f.items.filter((i) => i.section === section);
  const undo: UndoOp[] = [];
  for (const [n, it] of parsed.data.entries()) {
    if (it.id && current.some((c) => c.id === it.id)) undo.push(...(await writeWithEvents.update(ctx, "foundationItems", it.id, { key: it.key, text: it.text, value: it.value, sort: n }, { section })));
    else undo.push(...(await writeWithEvents.insert(ctx, "foundationItems", { foundationId: f.id, section, key: it.key, text: it.text, value: it.value, sort: n }, { section })).undo);
  }
  const keep = new Set(parsed.data.map((i) => i.id).filter(Boolean));
  for (const c of current.filter((c) => !keep.has(c.id))) undo.push(...(await writeWithEvents.remove(ctx, "foundationItems", c.id, [], { section })));
  return ok(ctx, slug, "fnd.toast.saved", {}, undo);
}

const CheckIn = z.object({ current: num, status: z.enum(STATUSES), note: text.default(""), next: text.default("") });

/** Weekly check-in on a key result: logs a check_ins row and updates the key result through writeWithEvents. */
export async function checkInKeyResult(slug: string, krId: string, input: z.input<typeof CheckIn>): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!(await mayEdit(ctx, "keyResults", krId))) return fail(ctx, "err.notAllowed");
  const v = CheckIn.safeParse(input);
  if (!v.success) return fail(ctx, "err.invalid");
  const [kr] = await db.select().from(keyResults).where(and(eq(keyResults.orgId, ctx.org.id), eq(keyResults.id, krId)));
  if (!kr) return fail(ctx, "err.invalid");
  const [obj] = await db.select().from(objectives).where(eq(objectives.id, kr.objectiveId));
  const undo = await writeWithEvents.update(ctx, "keyResults", krId, { current: v.data.current, status: v.data.status, checkedIn: true, history: [...kr.history, v.data.current] }, { section: "check-in", unitId: obj?.unitId ?? null });
  await db.insert(checkIns).values({ orgId: ctx.org.id, targetType: "key_result", targetId: krId, authorId: ctx.me.id, status: v.data.status, value: v.data.current, note: v.data.note, next: v.data.next, week: new Date().toISOString().slice(0, 10), createdBy: ctx.me.id });
  return ok(ctx, slug, "ck.toast.done", { name: kr.name }, undo);
}

const ItemCheckIn = z.object({ status: z.enum(STATUSES), confidence: z.number().int().min(1).max(3), progress: z.number().min(0).max(100).optional(), krs: z.record(z.string(), num).default({}), note: text.default(""), next: text.default("") });

/** Weekly check-in on an objective or initiative (prototype ckSave): logs a check_ins row with the status before; an initiative's status and progress, or an objective's key-result values, are updated through writeWithEvents. */
export async function checkInItem(slug: string, key: string, input: z.input<typeof ItemCheckIn>): Promise<Result> {
  const ctx = await getCtx(slug);
  const [type, id] = key.split(":") as [string, string];
  const v = ItemCheckIn.safeParse(input);
  if (!v.success || !id || (type !== "objective" && type !== "initiative")) return fail(ctx, "err.invalid");
  if (!(await mayEdit(ctx, type === "objective" ? "objectives" : "initiatives", id))) return fail(ctx, "err.notAllowed");
  const today = asOfDate(ctx.org.settings);
  const undo: UndoOp[] = [];
  let name = "", prev: Status = "not_started", unitId: string | null = null;
  if (type === "initiative") {
    const [i] = await db.select().from(initiatives).where(and(eq(initiatives.orgId, ctx.org.id), eq(initiatives.id, id)));
    if (!i) return fail(ctx, "err.invalid");
    name = i.name; prev = initiativeTone(i.status);
    undo.push(...(await writeWithEvents.update(ctx, "initiatives", id, { status: iniStatusFor(v.data.status), ...(v.data.progress !== undefined ? { progress: v.data.progress } : {}) }, { section: "check-in" })));
  } else {
    const [o] = await db.select().from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.id, id)));
    if (!o) return fail(ctx, "err.invalid");
    name = o.name; unitId = o.unitId;
    const ks = await db.select().from(keyResults).where(and(eq(keyResults.orgId, ctx.org.id), eq(keyResults.objectiveId, id)));
    prev = rollupStatus(ks.map((k) => k.status));
    for (const k of ks) {
      const val = v.data.krs[k.id];
      if (val === undefined || val === k.current) continue;
      undo.push(...(await writeWithEvents.update(ctx, "keyResults", k.id, { current: val, checkedIn: true, history: [...k.history, val] }, { section: "check-in", unitId })));
      undo.push(...(await writeWithEvents.insert(ctx, "checkIns", { targetType: "key_result", targetId: k.id, authorId: ctx.me.id, status: k.status, value: val, note: v.data.note, next: "", week: today }, { section: "check-in" })).undo);
    }
    // The objective's status is rolled up from its key results: a new status is set on its weakest key result (prototype ckSave).
    if (ks.length && v.data.status !== prev) {
      const weakest = [...ks].sort((a, b) => krProgress(a) - krProgress(b))[0]!;
      undo.push(...(await writeWithEvents.update(ctx, "keyResults", weakest.id, { status: v.data.status }, { section: "check-in", unitId })));
    }
  }
  undo.push(...(await writeWithEvents.insert(ctx, "checkIns", { targetType: type, targetId: id, authorId: ctx.me.id, status: v.data.status, prevStatus: prev, confidence: v.data.confidence, note: v.data.note, next: v.data.next, week: today }, { section: "check-in", unitId })).undo);
  return ok(ctx, slug, "ck.toast.item", { name }, undo);
}

/** Approve or reject a proposed decision (admins). */
export async function decide(slug: string, decisionId: string, status: "approved" | "rejected"): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!canEditStrategy(ctx.actor)) return fail(ctx, "err.notAllowed");
  const [d] = await db.select().from(decisions).where(and(eq(decisions.orgId, ctx.org.id), eq(decisions.id, decisionId)));
  if (!d) return fail(ctx, "err.invalid");
  const undo = await writeWithEvents.update(ctx, "decisions", decisionId, { status, ownerId: d.ownerId ?? ctx.me.id, decidedAt: new Date().toISOString().slice(0, 10) }, { section: "decisions" });
  return ok(ctx, slug, `health.toast.${status}`, { name: d.title }, undo);
}

/** Switch the framework pack: level names change everywhere (org-level UI text); no data is touched. */
export async function applyFramework(slug: string, key: string): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!canEditStrategy(ctx.actor)) return fail(ctx, "err.notAllowed");
  const previous = ctx.org.framework;
  const r = await setFramework(ctx, key);
  if (!r) return fail(ctx, "err.invalid");
  return { ok: true, message: fill(ctx.t["fw.toast.applied"] ?? "", { name: r }), undo: signUndo({ kind: "framework", key: previous }) };
}
