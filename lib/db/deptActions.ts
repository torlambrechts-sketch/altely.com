"use server";
import { signUndo } from "./undoToken";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { foundations, foundationVersions, events, objectives } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { getUnits } from "./queries";
import { foundationFor, getDeptStrategy, deptSnapshot } from "./department";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { canEditUnit } from "@/lib/domain/permissions";
import { compareGuardrail, nextStatus, type LifecycleAction } from "@/lib/domain/department";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const done = (ctx: Ctx, key: string, vars: Record<string, string | number>, undo: UndoOp[] = []): Result =>
  ({ ok: true, message: fill(ctx.t[key] ?? key, vars), undo: undo.length ? signUndo({ kind: "ops", ops: undo }) : undefined });
const fail = (ctx: Ctx, key: string, vars: Record<string, string | number> = {}): Result => ({ ok: false, message: fill(ctx.t[key] ?? key, vars) });

async function dept(slug: string, unitId: string) {
  const ctx = await getCtx(slug);
  // Any unit below the top can have its own strategy (departments, teams, countries).
  const unit = (await getUnits(ctx.org.id)).find((u) => u.id === unitId && u.parentId);
  if (!unit) throw new Error("Not a unit with its own strategy");
  return { ctx, unit, allowed: canEditUnit(ctx.actor, unitId) };
}

/** Editing an approved (or sent) strategy starts version n+1 as a draft; the approved version stays live. */
async function ensureDraft(ctx: Ctx, unitId: string, lead: string | null) {
  const f = await foundationFor(ctx, unitId);
  if (!f) {
    const company = await foundationFor(ctx, null);
    const [created] = await db.insert(foundations).values({ orgId: ctx.org.id, unitId, status: "draft", version: 1, approverId: company?.approverId ?? lead, createdBy: ctx.me.id }).returning();
    await db.insert(events).values({ orgId: ctx.org.id, entityType: "foundation", entityId: created!.id, unitId, actorId: ctx.me.id, kind: "started", version: 1 });
    return created!;
  }
  if (f.status === "approved") {
    const version = f.version + 1;
    await db.update(foundations).set({ status: "draft", version, updatedAt: new Date() }).where(eq(foundations.id, f.id));
    await db.insert(events).values({ orgId: ctx.org.id, entityType: "foundation", entityId: f.id, unitId, actorId: ctx.me.id, kind: "started", version });
    return { ...f, status: "draft" as const, version };
  }
  return f;
}

const Item = z.object({ id: z.string().optional(), key: z.string().trim(), text: z.string().trim().default(""), value: z.string().trim().default(""), pillarId: z.string().nullable().optional() });

/** Save one section of a department foundation (our part, where we play, how we win, guardrails). */
export async function saveDeptSection(slug: string, unitId: string, section: "our_part" | "wtp" | "htw" | "guardrail", input: z.input<typeof Item>[]): Promise<Result> {
  const { ctx, unit, allowed } = await dept(slug, unitId);
  if (!allowed) return fail(ctx, "err.notAllowed");
  const items = z.array(Item).parse(input.filter((i) => i.key?.trim()));
  if (section === "guardrail") {
    const s = await getDeptStrategy(ctx, unitId);
    const company = s.companyItems.filter((i) => i.section === "guardrail");
    const bad = items.find((g) => compareGuardrail(g.key, company.find((c) => c.key === g.key)?.value, g.value) === "looser");
    if (bad) return fail(ctx, "dept.err.looser", { name: bad.key });
  }
  const f = await ensureDraft(ctx, unitId, unit.leadId);
  const current = (await getDeptStrategy(ctx, unitId)).items.filter((i) => i.section === section);
  const meta = { section, unitId };
  const undo: UndoOp[] = [];
  for (const [n, it] of items.entries()) {
    const values = { key: it.key, text: it.text, value: it.value, pillarId: it.pillarId ?? null, sort: n };
    if (it.id && current.some((c) => c.id === it.id)) undo.push(...(await writeWithEvents.update(ctx, "foundationItems", it.id, values, meta)));
    else undo.push(...(await writeWithEvents.insert(ctx, "foundationItems", { foundationId: f.id, section, ...values }, meta)).undo);
  }
  const keep = new Set(items.map((i) => i.id).filter(Boolean));
  for (const c of current.filter((c) => !keep.has(c.id))) undo.push(...(await writeWithEvents.remove(ctx, "foundationItems", c.id, [], meta)));
  return done(ctx, "fnd.toast.saved", {}, undo);
}

export async function saveCharter(slug: string, unitId: string, charter: string): Promise<Result> {
  const { ctx, unit, allowed } = await dept(slug, unitId);
  if (!allowed) return fail(ctx, "err.notAllowed");
  const f = await ensureDraft(ctx, unitId, unit.leadId);
  const undo = await writeWithEvents.update(ctx, "foundations", f.id, { charter: charter.trim() }, { section: "charter", unitId });
  return done(ctx, "fnd.toast.saved", {}, undo);
}

/** Link a department objective to the company objective it supports, or mark it Run the business. */
export async function linkObjective(slug: string, objectiveId: string, supports: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const [o] = await db.select().from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.id, objectiveId)));
  if (!o?.unitId) return fail(ctx, "err.invalid");
  if (!canEditUnit(ctx.actor, o.unitId)) return fail(ctx, "err.notAllowed");
  const unit = (await getUnits(ctx.org.id)).find((u) => u.id === o.unitId);
  await ensureDraft(ctx, o.unitId, unit?.leadId ?? null);
  const rtb = supports === "rtb";
  let pillarId = o.pillarId;
  if (!rtb) pillarId = (await db.select({ p: objectives.pillarId }).from(objectives).where(eq(objectives.id, supports)))[0]?.p ?? o.pillarId;
  const undo = await writeWithEvents.update(ctx, "objectives", objectiveId, { supportsId: rtb ? null : supports, runTheBusiness: rtb, pillarId: rtb ? null : pillarId }, { section: "our_part", unitId: o.unitId });
  return done(ctx, "plan.toast.saved", { name: o.name }, undo);
}

const NewObjective = z.object({ name: z.string().trim().min(1), pillarId: z.string().nullable(), supportsId: z.string().nullable(), krName: z.string().trim().default(""), start: z.coerce.number().default(0), target: z.coerce.number().default(100), ownerId: z.string().nullable() });

export async function addDeptObjective(slug: string, unitId: string, input: z.input<typeof NewObjective>): Promise<Result> {
  const { ctx, unit, allowed } = await dept(slug, unitId);
  if (!allowed) return fail(ctx, "err.notAllowed");
  const v = NewObjective.safeParse(input);
  if (!v.success) return fail(ctx, "err.nameRequired");
  await ensureDraft(ctx, unitId, unit.leadId);
  const rtb = !v.data.pillarId && !v.data.supportsId;
  const { id, undo } = await writeWithEvents.insert(ctx, "objectives", { name: v.data.name, pillarId: v.data.pillarId, supportsId: v.data.supportsId, runTheBusiness: rtb, unitId, ownerId: v.data.ownerId ?? unit.leadId, sort: 999 }, { section: "our_part", unitId });
  if (v.data.krName) await writeWithEvents.insert(ctx, "keyResults", { objectiveId: id, name: v.data.krName, baseline: v.data.start, current: v.data.start, target: v.data.target, ownerId: v.data.ownerId ?? unit.leadId, status: "not_started" }, { section: "our_part", unitId });
  return done(ctx, "plan.toast.added", { name: v.data.name }, undo);
}

/** Send, approve, return, withdraw, or propose a change. */
export async function strategyLifecycle(slug: string, unitId: string, action: LifecycleAction, note = ""): Promise<Result> {
  const { ctx, unit, allowed } = await dept(slug, unitId);
  const s = await getDeptStrategy(ctx, unitId);
  const f = s.foundation;
  const isApprover = !!f && (f.approverId === ctx.me.id || ctx.actor.isAdmin);
  if (action === "approve" || action === "return" ? !isApprover : !allowed) return fail(ctx, "err.notAllowed");
  if (action === "propose") {
    const nf = await ensureDraft(ctx, unitId, unit.leadId);
    return done(ctx, "dept.toast.started", { v: nf.version });
  }
  if (!f) return fail(ctx, "err.invalid");
  const to = nextStatus(f.status, action);
  if (!to) return fail(ctx, "err.invalid");
  if (action === "send" && s.checks.some((c) => !c.ok)) return fail(ctx, "dept.err.checks");
  await db.update(foundations).set({ status: to, updatedAt: new Date(), ...(to === "approved" ? { approvedAt: new Date() } : {}) }).where(eq(foundations.id, f.id));
  const kind = { send: "sent", approve: "approved", return: "returned", withdraw: "withdrawn" }[action] as "sent" | "approved" | "returned" | "withdrawn";
  await db.insert(events).values({ orgId: ctx.org.id, entityType: "foundation", entityId: f.id, unitId, actorId: ctx.me.id, kind, version: f.version, note: note || null });
  if (to === "approved") {
    await db.insert(foundationVersions).values({ orgId: ctx.org.id, foundationId: f.id, version: f.version, snapshot: await deptSnapshot(f.id, unitId), approvedBy: ctx.me.id, approvedAt: new Date(), createdBy: ctx.me.id });
  }
  return done(ctx, `dept.toast.${action}`, { v: f.version, unit: unit.name });
}
