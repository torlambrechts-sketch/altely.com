"use server";
import { and, eq, desc, isNull } from "drizzle-orm";
import { z } from "zod";
import { after } from "next/server";
import { db } from "@/db/client";
import { comments, objectives, keyResults, checkIns, people, initiatives, periods, tasks, taskCollaborators } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { notify } from "./notify";
import { mentions, canKudos } from "@/lib/domain/discussion";
import { progress } from "@/lib/domain/okr";
import { COMMENT_ON, REACTIONS, type CommentOn } from "@/lib/domain/enums";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";
import { canSee } from "./visibility";
import { canDiscuss } from "@/lib/domain/permissions";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);

/** The commented thing: its title, owner, unit and where to open it. Null when it is not in this org. */
async function target(ctx: Ctx, on: CommentOn, id: string): Promise<{ title: string; ownerId: string | null; unitId: string | null; link: string; kr?: typeof keyResults.$inferSelect; watchers?: string[] } | null> {
  const org = ctx.org.id;
  if (on === "objective") {
    const [o] = await db.select().from(objectives).where(and(eq(objectives.orgId, org), eq(objectives.id, id)));
    if (!o || !(await canSee(ctx, "objective", o.id))) return null;
    return o ? { title: o.title, ownerId: o.ownerId, unitId: o.unitId, link: `execution?open=obj:${o.id}` } : null;
  }
  if (on === "map") {
    // F22 (AC101): notes on the cycle's company map, open to everyone in the organisation.
    const [p] = await db.select().from(periods).where(and(eq(periods.orgId, org), eq(periods.id, id)));
    return p ? { title: p.label, ownerId: null, unitId: null, link: "strategy?tab=company&view=map" } : null;
  }
  if (on === "period") {
    // F1: the cycle's kickoff thread, open to everyone in the organisation (viewers only read).
    const [p] = await db.select().from(periods).where(and(eq(periods.orgId, org), eq(periods.id, id)));
    return p ? { title: p.label, ownerId: null, unitId: null, link: "execution?tab=planning" } : null;
  }
  if (on === "initiative") {
    const [i] = await db.select().from(initiatives).where(and(isNull(initiatives.deletedAt), eq(initiatives.orgId, org), eq(initiatives.id, id)));
    return i && (await canSee(ctx, "initiative", i.id)) ? { title: i.title, ownerId: i.ownerId, unitId: i.unitId, link: `strategy?tab=initiatives&open=init:${i.id}` } : null;
  }
  if (on === "task") {
    // F19 (AC63, AC64): a task's thread lives with its parent; its owner and collaborators hear about comments.
    const [x] = await db.select().from(tasks).where(and(eq(tasks.orgId, org), eq(tasks.id, id)));
    if (!x) return null;
    const parent = await target(ctx, x.initiativeId ? "initiative" : "kr", (x.initiativeId ?? x.keyResultId)!);
    if (!parent) return null;
    const cs = await db.select({ p: taskCollaborators.personId }).from(taskCollaborators).where(and(eq(taskCollaborators.orgId, org), eq(taskCollaborators.taskId, x.id)));
    return { title: x.title, ownerId: x.ownerId, unitId: parent.unitId, link: parent.link, watchers: cs.map((c) => c.p) };
  }
  const krId = on === "kr" ? id : (await db.select({ k: checkIns.keyResultId }).from(checkIns).where(and(eq(checkIns.orgId, org), eq(checkIns.id, id))))[0]?.k;
  if (!krId) return null;
  const [k] = await db.select().from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, org), eq(keyResults.id, krId)));
  if (!k || !(await canSee(ctx, "kr", k.id))) return null;
  const author = on === "check_in" ? (await db.select({ a: checkIns.authorId }).from(checkIns).where(and(eq(checkIns.orgId, org), eq(checkIns.id, id))))[0]?.a ?? null : null;
  return { title: k.title, ownerId: author ?? k.ownerId, unitId: k.unitId, link: `home?tab=team&open=kr:${k.id}`, kr: k };
}

const PostInput = z.object({ on: z.enum(COMMENT_ON), entityId: z.string().min(1), body: z.string().trim().min(1).max(1000), parentId: z.string().nullable().default(null) });

/** Comment (or reply) on an objective, key result or check-in. Everyone in the org may comment. Mentions and the owner are notified. */
export async function postComment(slug: string, input: z.input<typeof PostInput>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  if (!canDiscuss(ctx.actor)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const v = PostInput.safeParse(input);
  if (!v.success) return { ok: false, message: t("discuss.err.body") };
  const tg = await target(ctx, v.data.on, v.data.entityId);
  if (!tg) return { ok: false, message: t("checkin.err.notFound") };
  if (v.data.parentId) {
    const [p] = await db.select().from(comments).where(and(eq(comments.orgId, ctx.org.id), eq(comments.id, v.data.parentId), eq(comments.entityId, v.data.entityId)));
    if (!p) return { ok: false, message: t("checkin.err.notFound") };
  }
  const r = await writeWithEvents.insert(ctx, "comments", { ...v.data, kind: "comment", authorId: ctx.me.id }, { section: "discussion", unitId: tg.unitId });
  after(async () => {
    const ps = await db.select({ id: people.id, name: people.name }).from(people).where(eq(people.orgId, ctx.org.id));
    const named = mentions(v.data.body, ps);
    await notify(ctx.org.id, named, "mention", { title: t("notify.mention", { who: ctx.me.name, title: tg.title }), body: v.data.body, link: tg.link }, ctx.me.id);
    await notify(ctx.org.id, [tg.ownerId, ...(tg.watchers ?? [])].filter((x) => x && !named.includes(x)), v.data.on === "task" ? "task" : "mention", { title: t("notify.comment", { who: ctx.me.name, title: tg.title }), body: v.data.body, link: tg.link }, ctx.me.id);
  });
  return { ok: true, message: t(v.data.parentId ? "discuss.toast.replied" : "discuss.toast.posted"), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

/** Resolve or reopen a thread: everyone who can see the item, not board viewers (F18). Undo flips it back. */
export async function setResolved(slug: string, id: string, resolved: boolean): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const [c] = await db.select().from(comments).where(and(eq(comments.orgId, ctx.org.id), eq(comments.id, id)));
  if (!c || c.parentId) return { ok: false, message: t("checkin.err.notFound") };
  if (!(await target(ctx, c.on, c.entityId))) return { ok: false, message: t("checkin.err.notFound") };
  if (!canDiscuss(ctx.actor)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const ops = await writeWithEvents.update(ctx, "comments", id, { resolvedAt: resolved ? new Date() : null }, { section: "discussion" });
  return { ok: true, message: t(resolved ? "discuss.toast.resolved" : "discuss.toast.reopened"), undo: signUndo({ kind: "ops", ops }) };
}

/** Add or take back my reaction on a check-in. */
export async function toggleReaction(slug: string, checkInId: string, emoji: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  if (!canDiscuss(ctx.actor)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (!(REACTIONS as readonly string[]).includes(emoji)) return { ok: false, message: t("err.invalid") };
  if (!(await target(ctx, "check_in", checkInId))) return { ok: false, message: t("checkin.err.notFound") };
  const [mine] = await db.select().from(comments).where(and(eq(comments.orgId, ctx.org.id), eq(comments.on, "check_in"), eq(comments.entityId, checkInId), eq(comments.kind, "reaction"), eq(comments.authorId, ctx.me.id), eq(comments.body, emoji)));
  const ops = mine
    ? await writeWithEvents.remove(ctx, "comments", mine.id, [], { section: "discussion" })
    : (await writeWithEvents.insert(ctx, "comments", { on: "check_in", entityId: checkInId, kind: "reaction", authorId: ctx.me.id, body: emoji }, { section: "discussion" })).undo;
  return { ok: true, message: t(mine ? "discuss.toast.unreacted" : "discuss.toast.reacted", { emoji }), undo: signUndo({ kind: "ops", ops }) };
}

/** Kudos on a key result that reached its target: posts to the team feed and tells the owner. */
export async function giveKudos(slug: string, krId: string, body: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  if (!canDiscuss(ctx.actor)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const text = z.string().trim().min(1).max(280).safeParse(body);
  if (!text.success) return { ok: false, message: t("discuss.err.body") };
  const tg = await target(ctx, "kr", krId);
  if (!tg?.kr) return { ok: false, message: t("checkin.err.notFound") };
  const [last] = await db.select().from(checkIns).where(and(eq(checkIns.orgId, ctx.org.id), eq(checkIns.keyResultId, krId))).orderBy(desc(checkIns.week), desc(checkIns.createdAt)).limit(1);
  if (!canKudos(progress(tg.kr, last?.value ?? tg.kr.startValue))) return { ok: false, message: t("discuss.err.kudos") };
  const r = await writeWithEvents.insert(ctx, "comments", { on: "kr", entityId: krId, kind: "kudos", authorId: ctx.me.id, body: text.data }, { section: "discussion", unitId: tg.unitId });
  const krOwner = tg.kr.ownerId;
  after(() => notify(ctx.org.id, [krOwner], "mention", { title: t("notify.kudos", { who: ctx.me.name, title: tg.title }), body: text.data, link: tg.link }, ctx.me.id));
  return { ok: true, message: t("discuss.toast.kudos", { title: tg.title }), undo: signUndo({ kind: "ops", ops: r.undo }) };
}
