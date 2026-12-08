"use server";
import { signUndo } from "./undoToken";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { workspaces } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { fill } from "@/lib/domain/format";
import { canEditStrategy } from "@/lib/domain/permissions";
import type { Result } from "./actions";

const done = (ctx: Ctx, key: string, vars: Record<string, string | number>, undo: UndoOp[] = []): Result =>
  ({ ok: true, message: fill(ctx.t[key] ?? key, vars), undo: undo.length ? signUndo({ kind: "ops", ops: undo }) : undefined });
const fail = (ctx: Ctx, key: string): Result => ({ ok: false, message: ctx.t[key] ?? key });
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const SprintInput = z.object({ name: z.string().trim().min(1), unitId: z.string().nullable(), workspaceId: z.string().nullable(), start: day, end: day, goal: z.string().trim().default("") });
/** New sprint (prototype spnew): planned, for a team or one person. */
export async function createSprint(slug: string, input: z.input<typeof SprintInput>): Promise<Result> {
  const ctx = await getCtx(slug);
  const v = SprintInput.safeParse(input);
  if (!v.success || v.data.end < v.data.start) return fail(ctx, "err.invalid");
  return done(ctx, "plan.toast.added", { name: v.data.name }, (await writeWithEvents.insert(ctx, "sprints", { ...v.data, status: "planned" }, { section: "sprints" })).undo);
}

/**
 * Decide a stage gate (prototype gate approve / send back): approving the initiate gate moves a proposed workspace to approved,
 * the plan gate to in delivery; sending back clears the request. The approver or an admin.
 */
export async function decideGate(slug: string, id: string, approve: boolean): Promise<Result> {
  const ctx = await getCtx(slug);
  const [w] = await db.select().from(workspaces).where(and(eq(workspaces.orgId, ctx.org.id), eq(workspaces.id, id)));
  if (!w?.gate) return fail(ctx, "err.invalid");
  if (!canEditStrategy(ctx.actor) && w.gate.approverId !== ctx.me.id) return fail(ctx, "err.notAllowed");
  const stage = approve ? (w.gate.phase === "initiate" ? "approved" : w.gate.phase === "plan" ? "in_delivery" : w.gate.phase === "close" ? "closed" : w.stage) : w.stage;
  return done(ctx, approve ? "pf.toast.approved" : "pf.toast.sentBack", { name: w.name }, await writeWithEvents.update(ctx, "workspaces", id, { gate: null, stage }, { section: "portfolio" }));
}
