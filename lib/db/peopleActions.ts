"use server";
import { signUndo } from "./undoToken";
import { canEditTask } from "@/lib/domain/permissions";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { comments, goals, templates, tasks } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { getPeople } from "./queries";
import { myTeam } from "./people";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { parseMentions } from "@/lib/domain/fiveAnswers";
import { GOAL_KINDS, TASK_STATUSES, TEMPLATE_TYPES, PRIORITIES } from "@/lib/domain/enums";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const done = (ctx: Ctx, key: string, vars: Record<string, string | number>, undo: UndoOp[] = []): Result =>
  ({ ok: true, message: fill(ctx.t[key] ?? key, vars), undo: undo.length ? signUndo({ kind: "ops", ops: undo }) : undefined });
const fail = (ctx: Ctx, key: string): Result => ({ ok: false, message: ctx.t[key] ?? key });
const num = z.coerce.number();

const GoalInput = z.object({
  personId: z.string(), name: z.string().trim().min(1), kind: z.enum(GOAL_KINDS), keyResultId: z.string().nullable(), due: z.string().nullable(),
  label: z.string().trim().default(""), unit: z.string().trim().default(""), base: num.default(0), current: num.default(0), target: num.default(100),
});

export async function saveGoal(slug: string, id: string | null, input: z.input<typeof GoalInput>): Promise<Result> {
  const ctx = await getCtx(slug);
  const v = GoalInput.safeParse(input);
  if (!v.success) return fail(ctx, "err.nameRequired");
  if (!(await myTeam(ctx)).includes(v.data.personId)) return fail(ctx, "err.notAllowed");
  const { label, unit, base, current, target, ...rest } = v.data;
  const values = { ...rest, metric: { label: label || v.data.name, unit, base, current, target } };
  if (id) return done(ctx, "plan.toast.saved", { name: v.data.name }, await writeWithEvents.update(ctx, "goals", id, values, { section: "goals" }));
  return done(ctx, "plan.toast.added", { name: v.data.name }, (await writeWithEvents.insert(ctx, "goals", values, { section: "goals" })).undo);
}

export async function deleteGoal(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const [g] = await db.select().from(goals).where(and(eq(goals.orgId, ctx.org.id), eq(goals.id, id)));
  if (!g || !(await myTeam(ctx)).includes(g.personId)) return fail(ctx, "err.notAllowed");
  return done(ctx, "plan.toast.deleted", { name: g.name }, await writeWithEvents.remove(ctx, "goals", id, [], { section: "goals" }));
}

/** Reply in a thread (or start one). @First L. names become mentions. */
export async function addComment(slug: string, root: string, body: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const text = body.trim();
  if (!text) return fail(ctx, "err.invalid");
  const [r] = await db.select().from(comments).where(and(eq(comments.orgId, ctx.org.id), eq(comments.id, root)));
  if (!r) return fail(ctx, "err.invalid");
  const mentions = parseMentions(text, await getPeople(ctx.org.id));
  const { undo } = await writeWithEvents.insert(ctx, "comments", { targetType: r.targetType, targetId: r.targetId, parentId: r.parentId ?? r.id, authorId: ctx.me.id, body: text, mentions }, { section: "comments" });
  return done(ctx, "mw.toast.replied", {}, undo);
}

const ShoutInput = z.object({ toId: z.string(), valueId: z.string().nullable(), text: z.string().trim().min(1) });
export async function addShoutout(slug: string, input: z.input<typeof ShoutInput>): Promise<Result> {
  const ctx = await getCtx(slug);
  const v = ShoutInput.safeParse(input);
  if (!v.success) return fail(ctx, "err.invalid");
  const name = (await getPeople(ctx.org.id)).find((p) => p.id === v.data.toId)?.name ?? "";
  return done(ctx, "values.toast.sent", { name }, (await writeWithEvents.insert(ctx, "shoutouts", { ...v.data, fromId: ctx.me.id }, { section: "value" })).undo);
}

const TemplateInput = z.object({ type: z.enum(TEMPLATE_TYPES), name: z.string().trim().min(1), category: z.string().trim().default(""), description: z.string().trim().default("") });
/** Anyone drafts a company template; admins publish. */
export async function addTemplate(slug: string, input: z.input<typeof TemplateInput>): Promise<Result> {
  const ctx = await getCtx(slug);
  const v = TemplateInput.safeParse(input);
  if (!v.success) return fail(ctx, "err.nameRequired");
  return done(ctx, "plan.toast.added", { name: v.data.name }, (await writeWithEvents.insert(ctx, "templates", { ...v.data, source: "company", published: false }, { section: "templates" })).undo);
}
export async function publishTemplate(slug: string, id: string, published: boolean): Promise<Result> {
  const ctx = await getCtx(slug);
  if (!ctx.actor.isAdmin) return fail(ctx, "err.notAllowed");
  const [t] = await db.select().from(templates).where(and(eq(templates.orgId, ctx.org.id), eq(templates.id, id)));
  if (!t || t.source !== "company") return fail(ctx, "err.invalid");
  return done(ctx, published ? "tpl.toast.published" : "tpl.toast.unpublished", { name: t.name }, await writeWithEvents.update(ctx, "templates", id, { published }, { section: "templates" }));
}
export async function deleteTemplate(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const [t] = await db.select().from(templates).where(and(eq(templates.orgId, ctx.org.id), eq(templates.id, id)));
  if (!t || t.source !== "company" || (t.published && !ctx.actor.isAdmin)) return fail(ctx, "err.notAllowed");
  return done(ctx, "plan.toast.deleted", { name: t.name }, await writeWithEvents.remove(ctx, "templates", id, [], { section: "templates" }));
}

const TaskInput = z.object({ name: z.string().trim().min(1), ownerId: z.string().nullable(), initiativeId: z.string().nullable().optional(), workspaceId: z.string().nullable(), sprintId: z.string().nullable(), status: z.enum(TASK_STATUSES).default("to_do"), priority: z.enum(PRIORITIES).nullable(), due: z.string().nullable(), estimate: z.number().min(0).nullable().optional(), focusOn: z.string().nullable().optional() });
export async function saveTask(slug: string, id: string | null, input: Partial<z.input<typeof TaskInput>>): Promise<Result> {
  const ctx = await getCtx(slug);
  const v = (id ? TaskInput.partial() : TaskInput).safeParse(input);
  if (!v.success) return fail(ctx, "err.nameRequired");
  if (id) {
    const [t] = await db.select().from(tasks).where(and(eq(tasks.orgId, ctx.org.id), eq(tasks.id, id)));
    if (!t) return fail(ctx, "err.invalid");
    if (!canEditTask(ctx.actor, t)) return fail(ctx, "err.notAllowed");
    return done(ctx, "plan.toast.saved", { name: t.name }, await writeWithEvents.update(ctx, "tasks", id, v.data, { section: "tasks" }));
  }
  return done(ctx, "plan.toast.added", { name: (v.data as { name: string }).name }, (await writeWithEvents.insert(ctx, "tasks", v.data, { section: "tasks" })).undo);
}
export async function deleteTask(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const [t] = await db.select().from(tasks).where(and(eq(tasks.orgId, ctx.org.id), eq(tasks.id, id)));
  if (!t) return fail(ctx, "err.invalid");
  if (!canEditTask(ctx.actor, t)) return fail(ctx, "err.notAllowed");
  return done(ctx, "plan.toast.deleted", { name: t.name }, await writeWithEvents.remove(ctx, "tasks", id, [], { section: "tasks" }));
}
