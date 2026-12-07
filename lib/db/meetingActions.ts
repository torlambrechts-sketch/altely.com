"use server";
import { signUndo } from "./undoToken";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { meetings, issues, tasks, actions, decisions } from "@/db/schema";
import { canEditStrategy } from "@/lib/domain/permissions";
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
/** "→ Work item" (prototype act2task): the action becomes a task for its owner, linked back to the action. */
export async function actionToTask(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const [a] = await db.select().from(actions).where(and(eq(actions.orgId, ctx.org.id), eq(actions.id, id)));
  if (!a || a.taskId) return fail(ctx, "err.invalid");
  const ins = await writeWithEvents.insert(ctx, "tasks", { name: a.title, ownerId: a.ownerId, due: a.due, status: "to_do" }, { section: "tasks" });
  const undo = [...ins.undo, ...(await writeWithEvents.update(ctx, "actions", id, { taskId: ins.id }, { section: "actions" }))];
  return done(ctx, "act.toast.task", { name: a.title }, undo);
}
/** Propose a decision for the leadership team to vote on (no meeting). */
export async function proposeDecision(slug: string, title: string): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!text.min(1).safeParse(title).success) return fail(ctx, "err.nameRequired");
  return done(ctx, "dec.toast.proposed", { name: title.trim() }, (await writeWithEvents.insert(ctx, "decisions", { title: title.trim(), proposedBy: ctx.me.id, status: "proposed" }, { section: "decisions" })).undo);
}
/** Name who decides a proposed decision. */
export async function setDecider(slug: string, id: string, ownerId: string | null): Promise<Result> {
  const ctx = await getCtx(slug);
  const [d] = await db.select().from(decisions).where(and(eq(decisions.orgId, ctx.org.id), eq(decisions.id, id)));
  if (!d) return fail(ctx, "err.invalid");
  return done(ctx, "plan.toast.saved", { name: d.title }, await writeWithEvents.update(ctx, "decisions", id, { ownerId: ownerId || null }, { section: "decisions" }));
}
/** Approve, reject, defer or reopen a decision (prototype decfin): the decider or an admin. */
export async function finalizeDecision(slug: string, id: string, status: "approved" | "rejected" | "deferred" | "proposed"): Promise<Result> {
  const ctx = await getCtx(slug);
  const [d] = await db.select().from(decisions).where(and(eq(decisions.orgId, ctx.org.id), eq(decisions.id, id)));
  if (!d || !z.enum(["approved", "rejected", "deferred", "proposed"]).safeParse(status).success) return fail(ctx, "err.invalid");
  if (!canEditStrategy(ctx.actor) && d.ownerId !== ctx.me.id) return fail(ctx, "err.notAllowed");
  const decidedAt = status === "proposed" ? null : new Date().toISOString().slice(0, 10);
  return done(ctx, `dec.toast.${status}`, { name: d.title }, await writeWithEvents.update(ctx, "decisions", id, { status, decidedAt, ownerId: d.ownerId ?? (status === "proposed" ? null : ctx.me.id) }, { section: "decisions" }));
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

const IssueInput = z.object({ title: text.min(1), templateId: z.string().nullable().optional(), rank: z.coerce.number().int().min(0).max(3).optional() });
export async function raiseIssue(slug: string, input: string | z.input<typeof IssueInput>): Promise<Result> {
  const ctx = await getCtx(slug);
  const v = IssueInput.safeParse(typeof input === "string" ? { title: input } : input);
  if (!v.success) return fail(ctx, "err.nameRequired");
  return done(ctx, "iss.toast.raised", { name: v.data.title }, (await writeWithEvents.insert(ctx, "issues", { title: v.data.title, raisedBy: ctx.me.id, rank: v.data.rank ?? 0, votes: [], status: "open", templateId: v.data.templateId ?? null }, { section: "issues" })).undo);
}
async function issue(ctx: Ctx, id: string) {
  const [i] = await db.select().from(issues).where(and(eq(issues.orgId, ctx.org.id), eq(issues.id, id)));
  return i;
}
/** Priority 1–3 (the top three for the meeting), or 0 to clear; choosing the current priority clears it (prototype issprio). */
export async function setIssuePriority(slug: string, id: string, rank: number): Promise<Result> {
  const ctx = await getCtx(slug);
  const i = await issue(ctx, id);
  if (!i || !z.number().int().min(0).max(3).safeParse(rank).success) return fail(ctx, "err.invalid");
  const next = i.rank === rank ? 0 : rank;
  return done(ctx, next ? "iss.toast.priority" : "iss.toast.noPriority", { name: i.title, n: next }, await writeWithEvents.update(ctx, "issues", id, { rank: next }, { section: "issues" }));
}
export async function voteIssue(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const i = await issue(ctx, id);
  if (!i) return fail(ctx, "err.invalid");
  const votes = i.votes.includes(ctx.me.id) ? i.votes.filter((v) => v !== ctx.me.id) : [...i.votes, ctx.me.id];
  return done(ctx, "iss.toast.voted", { name: i.title }, await writeWithEvents.update(ctx, "issues", id, { votes }, { section: "issues" }));
}
const SolveInput = z.object({ solution: text.min(1), todo: z.object({ ownerId: z.string().nullable(), due: z.string().nullable() }).nullable().optional(), decision: z.boolean().optional() });
/** Solve an issue (prototype mIssSolve): the solution, optionally a to-do (a task) and a decision on record. */
export async function solveIssue(slug: string, id: string, input: string | z.input<typeof SolveInput>): Promise<Result> {
  const ctx = await getCtx(slug);
  const i = await issue(ctx, id);
  const v = SolveInput.safeParse(typeof input === "string" ? { solution: input } : input);
  if (!i) return fail(ctx, "err.invalid");
  if (!v.success) return fail(ctx, "err.nameRequired");
  const undo = await writeWithEvents.update(ctx, "issues", id, { status: "solved", solvedBy: ctx.me.id, solvedAt: new Date(), solution: v.data.solution }, { section: "issues" });
  if (v.data.todo) undo.push(...(await writeWithEvents.insert(ctx, "tasks", { name: v.data.solution, ownerId: v.data.todo.ownerId, due: v.data.todo.due, status: "to_do" }, { section: "tasks" })).undo);
  if (v.data.decision) undo.push(...(await writeWithEvents.insert(ctx, "decisions", { title: v.data.solution, proposedBy: ctx.me.id, ownerId: ctx.me.id, status: "approved", decidedAt: new Date().toISOString().slice(0, 10) }, { section: "decisions" })).undo);
  return done(ctx, "iss.toast.solved", { name: i.title }, undo);
}
export async function reopenIssue(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const i = await issue(ctx, id);
  if (!i) return fail(ctx, "err.invalid");
  return done(ctx, "iss.toast.reopened", { name: i.title }, await writeWithEvents.update(ctx, "issues", id, { status: "open", solvedBy: null, solvedAt: null, solution: "" }, { section: "issues" }));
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

const MeetingInput = z.object({ templateId: z.string().min(1), name: text.min(1), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), time: text.default(""), minutes: z.coerce.number().int().min(5).max(1440), chairId: z.string().nullable() });
/** Create a meeting from a template (prototype mnewt). */
export async function createMeeting(slug: string, input: z.input<typeof MeetingInput>): Promise<Result> {
  const ctx = await getCtx(slug);
  const v = MeetingInput.safeParse(input);
  if (!v.success) return fail(ctx, "err.invalid");
  return done(ctx, "plan.toast.added", { name: v.data.name }, (await writeWithEvents.insert(ctx, "meetings", { ...v.data, status: "planned" }, { section: "meetings" })).undo);
}

/**
 * Follow up a mark in a meeting's notes (prototype mkgo): a task mark becomes a task (owner: the note-taker), a decision mark is logged
 * as a decision of the meeting, a risk mark goes into the risk register. The mark remembers what it became.
 */
export async function followUpMark(slug: string, meetingId: string, markId: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const m = await meeting(ctx, meetingId);
  const mk = m?.marks.find((x) => x.id === markId);
  if (!m || !mk || mk.ref || !["task", "dec", "risk"].includes(mk.kind)) return fail(ctx, "err.invalid");
  const due = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  const ins = mk.kind === "task" ? await writeWithEvents.insert(ctx, "tasks", { name: mk.text, ownerId: m.noteBy ?? ctx.me.id, due, status: "to_do" }, { section: "tasks" })
    : mk.kind === "dec" ? await writeWithEvents.insert(ctx, "decisions", { title: mk.text, meetingId, proposedBy: m.noteBy ?? ctx.me.id, ownerId: m.chairId, status: "approved", decidedAt: m.date }, { section: "decisions" })
    : await writeWithEvents.insert(ctx, "risks", { name: mk.text, ownerId: m.chairId ?? ctx.me.id }, { section: "risks" });
  const marks = m.marks.map((x) => (x.id === markId ? { ...x, ref: ins.id } : x));
  const undo = [...ins.undo, ...(await writeWithEvents.update(ctx, "meetings", meetingId, { marks }, { section: "notes" }))];
  return done(ctx, `note.toast.${mk.kind}`, { name: mk.text }, undo);
}
export async function removeMark(slug: string, meetingId: string, markId: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const m = await meeting(ctx, meetingId);
  if (!m || !m.marks.some((x) => x.id === markId)) return fail(ctx, "err.invalid");
  return done(ctx, "note.toast.removed", {}, await writeWithEvents.update(ctx, "meetings", meetingId, { marks: m.marks.filter((x) => x.id !== markId) }, { section: "notes" }));
}
