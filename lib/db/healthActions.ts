"use server";
import { signUndo } from "./undoToken";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { keyResults, pulseRuns, pulseResponses, initiatives } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { canEditPlanItem } from "@/lib/domain/permissions";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const done = (ctx: Ctx, key: string, vars: Record<string, string | number>, undo: UndoOp[] = []): Result =>
  ({ ok: true, message: fill(ctx.t[key] ?? key, vars), undo: undo.length ? signUndo({ kind: "ops", ops: undo }) : undefined });
const fail = (ctx: Ctx, key: string): Result => ({ ok: false, message: ctx.t[key] ?? key });
const text = z.string().trim().max(2000);

/** Health › "Add to issues" (prototype hraise): the warning goes on the issues list, remembered by its key. */
export async function raiseWarning(slug: string, key: string, title: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const v = z.object({ key: z.string().min(1).max(120), title: z.string().trim().min(1).max(300) }).safeParse({ key, title });
  if (!v.success) return fail(ctx, "err.invalid");
  const r = await writeWithEvents.insert(ctx, "issues", { title: v.data.title, raisedBy: ctx.me.id, sourceKey: v.data.key }, { section: "health" });
  return done(ctx, "hl.toast.raised", { name: v.data.title }, r.undo);
}

/** Lead or lag on a key result, and the lead measure a lag result is paired with. */
export async function setKrKind(slug: string, krId: string, kind: "lead" | "lag" | null, leadId: string | null): Promise<Result> {
  const ctx = await getCtx(slug);
  const v = z.object({ kind: z.enum(["lead", "lag"]).nullable(), leadId: z.string().nullable() }).safeParse({ kind, leadId });
  if (!v.success) return fail(ctx, "err.invalid");
  const [k] = await db.select().from(keyResults).where(and(eq(keyResults.orgId, ctx.org.id), eq(keyResults.id, krId)));
  if (!k) return fail(ctx, "err.invalid");
  if (!canEditPlanItem(ctx.actor, { ownerId: k.ownerId })) return fail(ctx, "err.notAllowed");
  const undo = await writeWithEvents.update(ctx, "keyResults", krId, { kind: v.data.kind, leadId: v.data.kind === "lag" ? v.data.leadId : null }, { section: "health" });
  return done(ctx, "plan.toast.saved", { name: k.name }, undo);
}

const Pulse = z.object({ recall: z.array(text).max(5), ratings: z.record(z.string(), z.number().int().min(1).max(5)), rank: z.record(z.string(), z.number().int().min(1).max(20)).nullable() });
/** My answers to the current strategy pulse (prototype hPulseV): the priorities I can name, and five 1–5 ratings. */
export async function answerPulse(slug: string, input: z.input<typeof Pulse>): Promise<Result> {
  const ctx = await getCtx(slug);
  const v = Pulse.safeParse(input);
  if (!v.success) return fail(ctx, "err.invalid");
  const [run] = await db.select().from(pulseRuns).where(eq(pulseRuns.orgId, ctx.org.id)).orderBy(pulseRuns.at).limit(50).then((r) => r.slice(-1));
  if (!run) return fail(ctx, "err.invalid");
  const [mine] = await db.select().from(pulseResponses).where(and(eq(pulseResponses.orgId, ctx.org.id), eq(pulseResponses.runId, run.id), eq(pulseResponses.personId, ctx.me.id)));
  const values = { recall: v.data.recall.filter(Boolean), ratings: v.data.ratings, rank: v.data.rank };
  const undo = mine ? await writeWithEvents.update(ctx, "pulseResponses", mine.id, values, { section: "health" }) : (await writeWithEvents.insert(ctx, "pulseResponses", { ...values, runId: run.id, personId: ctx.me.id }, { section: "health" })).undo;
  return done(ctx, "hl.toast.pulse", { name: run.label }, undo);
}

const Retro = z.object({ planned: text, happened: text, why: text, change: text });
/** A retrospective on a finished or overdue initiative (prototype mRetro): planned, what happened, why, what we change. */
export async function saveRetro(slug: string, initiativeId: string, input: z.input<typeof Retro>): Promise<Result> {
  const ctx = await getCtx(slug);
  const v = Retro.safeParse(input);
  if (!v.success) return fail(ctx, "err.invalid");
  const [i] = await db.select().from(initiatives).where(and(eq(initiatives.orgId, ctx.org.id), eq(initiatives.id, initiativeId)));
  if (!i) return fail(ctx, "err.invalid");
  const r = await writeWithEvents.insert(ctx, "retrospectives", { targetType: "initiative", targetId: initiativeId, authorId: ctx.me.id, ...v.data }, { section: "health" });
  return done(ctx, "hl.toast.retro", { name: i.name }, r.undo);
}
