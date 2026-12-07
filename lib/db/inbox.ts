import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { comments, tasks, actions, decisions, meetings, objectives, keyResults, initiatives, kpis, userPrefs } from "@/db/schema";
import { getPeople } from "./queries";
import { asOfDate } from "@/lib/domain/heatmap";
import { areaOf, commentKind, BADGE_KINDS, type InboxKind } from "@/lib/domain/inbox";
import type { Ctx } from "./context";

export type InboxEntry = {
  id: string; kind: InboxKind; key: string; type: string; itemName: string; area: string;
  byId: string | null; at: string; text: string; unread: boolean; commentId: string | null; threadId: string | null; due?: string | null;
};

/** Which inbox entries this person has read (user_prefs `inbox:seen`). */
export async function inboxSeen(ctx: Ctx): Promise<Record<string, boolean>> {
  const [p] = await db.select().from(userPrefs).where(and(eq(userPrefs.orgId, ctx.org.id), eq(userPrefs.personId, ctx.me.id), eq(userPrefs.key, "inbox:seen")));
  return (p?.value as Record<string, boolean>) ?? {};
}

/** Everything that needs me (prototype inboxItems): mentions, replies, threads I follow, tasks assigned to me, meeting actions, votes. */
export async function inboxEntries(ctx: Ctx): Promise<InboxEntry[]> {
  const me = ctx.me.id;
  const [cs, ts, as, ds, ms, os, ks, is, mk, seen] = await Promise.all([
    db.select().from(comments).where(eq(comments.orgId, ctx.org.id)),
    db.select().from(tasks).where(eq(tasks.orgId, ctx.org.id)),
    db.select().from(actions).where(and(eq(actions.orgId, ctx.org.id), eq(actions.ownerId, me), eq(actions.status, "open"))),
    db.select().from(decisions).where(and(eq(decisions.orgId, ctx.org.id), eq(decisions.status, "proposed"))),
    db.select({ id: meetings.id, name: meetings.name, chairId: meetings.chairId }).from(meetings).where(eq(meetings.orgId, ctx.org.id)),
    db.select({ id: objectives.id, name: objectives.name }).from(objectives).where(eq(objectives.orgId, ctx.org.id)),
    db.select({ id: keyResults.id, name: keyResults.name }).from(keyResults).where(eq(keyResults.orgId, ctx.org.id)),
    db.select({ id: initiatives.id, name: initiatives.name }).from(initiatives).where(eq(initiatives.orgId, ctx.org.id)),
    db.select({ id: kpis.id, name: kpis.name }).from(kpis).where(eq(kpis.orgId, ctx.org.id)),
    inboxSeen(ctx),
  ]);
  const nameOf = (type: string, id: string) => (type === "objective" ? os : type === "key_result" ? ks : type === "initiative" ? is : type === "kpi" ? mk : type === "meeting" ? ms : []).find((x) => x.id === id)?.name ?? ts.find((x) => x.id === id)?.name ?? "";
  const out: InboxEntry[] = [];
  for (const c of cs) {
    const thread = c.parentId ?? c.id;
    const inThread = cs.filter((x) => (x.parentId ?? x.id) === thread && x.id !== c.id);
    const onTarget = cs.filter((x) => x.targetType === c.targetType && x.targetId === c.targetId);
    const kind = commentKind({ authorId: c.authorId, mentions: c.mentions, threadAuthors: c.parentId ? inThread.filter((x) => x.createdAt <= c.createdAt).map((x) => x.authorId ?? "") : [], targetFollowed: onTarget.some((x) => x.authorId === me || x.mentions.includes(me)) }, me);
    if (!kind) continue;
    out.push({ id: `cv:${c.id}`, kind, key: `${c.targetType}:${c.targetId}`, type: c.targetType, itemName: nameOf(c.targetType, c.targetId), area: areaOf(c.targetType), byId: c.authorId, at: c.createdAt.toISOString(), text: c.body, unread: false, commentId: c.id, threadId: thread });
  }
  for (const t of ts) if (t.ownerId === me && t.status !== "done" && t.createdBy && t.createdBy !== me)
    out.push({ id: `as:${t.id}`, kind: "assigned", key: `task:${t.id}`, type: "task", itemName: t.name, area: "work", byId: t.createdBy, at: t.createdAt.toISOString(), text: t.name, unread: false, commentId: null, threadId: null });
  for (const a of as)
    out.push({ id: `ac:${a.id}`, kind: "action", key: a.meetingId ? `meeting:${a.meetingId}` : `action:${a.id}`, type: "meeting", itemName: ms.find((m) => m.id === a.meetingId)?.name ?? "", area: "meetings", byId: ms.find((m) => m.id === a.meetingId)?.chairId ?? null, at: `${a.due ?? ""}T00:00:00.000Z`, text: a.title, unread: false, commentId: null, threadId: null, due: a.due });
  for (const d of ds) if (!d.votes[me])
    out.push({ id: `vo:${d.id}`, kind: "vote", key: `decision:${d.id}`, type: "decision", itemName: d.title, area: "meetings", byId: d.proposedBy, at: d.createdAt.toISOString(), text: d.title, unread: false, commentId: null, threadId: null });
  for (const e of out) e.unread = !seen[e.id];
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

export async function inboxVM(ctx: Ctx) {
  const [entries, ppl] = await Promise.all([inboxEntries(ctx), getPeople(ctx.org.id)]);
  return { entries, today: asOfDate(ctx.org.settings), people: Object.fromEntries(ppl.map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color }])), me: ctx.me.id };
}
export type InboxVM = Awaited<ReturnType<typeof inboxVM>>;

/** Unread entries that count for the badge. */
export const inboxUnread = async (ctx: Ctx) => (await inboxEntries(ctx)).filter((e) => e.unread && BADGE_KINDS.includes(e.kind)).length;
