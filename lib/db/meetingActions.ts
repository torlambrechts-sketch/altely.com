"use server";
import { signUndo } from "./undoToken";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { meetings, issues, tasks } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const done = (ctx: Ctx, key: string, vars: Record<string, string | number>, undo: UndoOp[] = []): Result =>
  ({ ok: true, message: fill(ctx.t[key] ?? key, vars), undo: undo.length ? signUndo({ kind: "ops", ops: undo }) : undefined });
const fail = (ctx: Ctx, key: string): Result => ({ ok: false, message: ctx.t[key] ?? key });
const text = z.string().trim();

async function meeting(ctx: Ctx, id: string) {
  const [m] = await db.select().from(meetings).where(and(eq(meetings.orgId, ctx.org.id), eq(meetings.id, id)));
  return m;
}

export async function saveMeetingNotes(slug: string, id: string, notes: string): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!(await meeting(ctx, id))) return fail(ctx, "err.invalid");
  return done(ctx, "mtg.toast.notes", {}, await writeWithEvents.update(ctx, "meetings", id, { notes }, { section: "meetings" }));
}

export async function setMeetingStatus(slug: string, id: string, status: "planned" | "held" | "cancelled"): Promise<Result> {
  const ctx = await getCtx(slug);
  const m = await meeting(ctx, id);
  if (!m) return fail(ctx, "err.invalid");
  return done(ctx, `mtg.toast.${status}`, { name: m.name }, await writeWithEvents.update(ctx, "meetings", id, { status }, { section: "meetings" }));
}

const ActionInput = z.object({ title: text.min(1), ownerId: z.string().nullable(), due: z.string().nullable(), meetingId: z.string().nullable() });
export async function addAction(slug: string, input: z.input<typeof ActionInput>): Promise<Result> {
  const ctx = await getCtx(slug);
  const v = ActionInput.safeParse(input);
  if (!v.success) return fail(ctx, "err.nameRequired");
  return done(ctx, "plan.toast.added", { name: v.data.title }, (await writeWithEvents.insert(ctx, "actions", { ...v.data, status: "open" }, { section: "actions" })).undo);
}
export async function setActionStatus(slug: string, id: string, status: "open" | "done"): Promise<Result> {
  const ctx = await getCtx(slug);
  return done(ctx, "plan.toast.saved", { name: "" }, await writeWithEvents.update(ctx, "actions", id, { status }, { section: "actions" }));
}

export async function addMeetingDecision(slug: string, meetingId: string, title: string): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!text.min(1).safeParse(title).success) return fail(ctx, "err.nameRequired");
  return done(ctx, "plan.toast.added", { name: title }, (await writeWithEvents.insert(ctx, "decisions", { title: title.trim(), meetingId, proposedBy: ctx.me.id, status: "proposed" }, { section: "decisions" })).undo);
}

export async function raiseIssue(slug: string, title: string): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!text.min(1).safeParse(title).success) return fail(ctx, "err.nameRequired");
  return done(ctx, "iss.toast.raised", { name: title }, (await writeWithEvents.insert(ctx, "issues", { title: title.trim(), raisedBy: ctx.me.id, rank: 0, votes: [], status: "open" }, { section: "issues" })).undo);
}
export async function rankIssue(slug: string, id: string, delta: 1 | -1): Promise<Result> {
  const ctx = await getCtx(slug);
  const [i] = await db.select().from(issues).where(and(eq(issues.orgId, ctx.org.id), eq(issues.id, id)));
  if (!i) return fail(ctx, "err.invalid");
  return done(ctx, "iss.toast.ranked", { name: i.title, n: i.rank + delta }, await writeWithEvents.update(ctx, "issues", id, { rank: i.rank + delta }, { section: "issues" }));
}
export async function voteIssue(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const [i] = await db.select().from(issues).where(and(eq(issues.orgId, ctx.org.id), eq(issues.id, id)));
  if (!i) return fail(ctx, "err.invalid");
  const votes = i.votes.includes(ctx.me.id) ? i.votes.filter((v) => v !== ctx.me.id) : [...i.votes, ctx.me.id];
  return done(ctx, "iss.toast.voted", { name: i.title }, await writeWithEvents.update(ctx, "issues", id, { votes }, { section: "issues" }));
}
export async function solveIssue(slug: string, id: string, solution: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const [i] = await db.select().from(issues).where(and(eq(issues.orgId, ctx.org.id), eq(issues.id, id)));
  if (!i) return fail(ctx, "err.invalid");
  return done(ctx, "iss.toast.solved", { name: i.title }, await writeWithEvents.update(ctx, "issues", id, { status: "solved", solvedBy: ctx.me.id, solvedAt: new Date(), solution: solution.trim() }, { section: "issues" }));
}

const AgendaInput = z.array(z.object({ title: text.min(1), minutes: z.coerce.number().int().min(1).max(480), kind: z.enum(["info", "review", "plan", "decide"]), source: z.enum(["", "krs", "kpis", "tasks", "risks", "issues", "actions", "scorecard"]) }));
const TemplateInput = z.object({ name: text.min(1), cadence: text, minutes: z.coerce.number().int().min(5), purpose: text.default(""), agenda: AgendaInput });
export async function saveMeetingTemplate(slug: string, id: string | null, input: z.input<typeof TemplateInput>): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!ctx.actor.isAdmin) return fail(ctx, "err.notAllowed");
  const v = TemplateInput.safeParse(input);
  if (!v.success) return fail(ctx, "err.invalid");
  if (id) return done(ctx, "plan.toast.saved", { name: v.data.name }, await writeWithEvents.update(ctx, "meetingTemplates", id, v.data, { section: "meeting_templates" }));
  return done(ctx, "plan.toast.added", { name: v.data.name }, (await writeWithEvents.insert(ctx, "meetingTemplates", { ...v.data, sort: 99 }, { section: "meeting_templates" })).undo);
}

/** My week: plan a task on a day (or clear it), and set its estimate. */
export async function planTask(slug: string, id: string, plannedOn: string | null, estimate?: number): Promise<Result> {
  const ctx = await getCtx(slug);
  const [t] = await db.select().from(tasks).where(and(eq(tasks.orgId, ctx.org.id), eq(tasks.id, id)));
  if (!t || t.ownerId !== ctx.me.id) return fail(ctx, "err.notAllowed");
  return done(ctx, "plan.toast.saved", { name: t.name }, await writeWithEvents.update(ctx, "tasks", id, { plannedOn, ...(estimate !== undefined ? { estimate } : {}) }, { section: "tasks" }));
}
