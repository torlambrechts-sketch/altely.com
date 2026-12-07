"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { comments, decisions, userPrefs } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { inboxEntries, inboxSeen } from "./inbox";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

async function saveSeen(ctx: Ctx, seen: Record<string, boolean>) {
  await db.insert(userPrefs).values({ orgId: ctx.org.id, personId: ctx.me.id, key: "inbox:seen", value: seen })
    .onConflictDoUpdate({ target: [userPrefs.orgId, userPrefs.personId, userPrefs.key], set: { value: seen, updatedAt: new Date() } });
}

/** Mark inbox entries read or unread (opening an entry marks it read). */
export async function setInboxRead(slug: string, ids: string[], read: boolean, quiet = false): Promise<Result> {
  const ctx = await getCtx(slug);
  const v = z.array(z.string().max(120)).max(500).safeParse(ids);
  if (!v.success) return { ok: false, message: ctx.t["err.invalid"] ?? "" };
  const before = await inboxSeen(ctx);
  const next = { ...before };
  for (const id of v.data) { if (read) next[id] = true; else delete next[id]; }
  await saveSeen(ctx, next);
  return { ok: true, message: quiet ? "" : ctx.t[read ? "ib.toast.read" : "ib.toast.unread"] ?? "", undo: quiet ? undefined : signUndo({ kind: "pref", key: "inbox:seen", value: before }) };
}

export async function markAllInboxRead(slug: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const before = await inboxSeen(ctx);
  const next = { ...before };
  for (const e of await inboxEntries(ctx)) next[e.id] = true;
  await saveSeen(ctx, next);
  return { ok: true, message: ctx.t["ib.toast.allRead"] ?? "", undo: signUndo({ kind: "pref", key: "inbox:seen", value: before }) };
}

/** Turn a comment into a task for me (prototype cvconv → task). */
export async function commentToTask(slug: string, commentId: string): Promise<Result> {
  const ctx = await getCtx(slug);
  const [c] = await db.select().from(comments).where(and(eq(comments.orgId, ctx.org.id), eq(comments.id, commentId)));
  if (!c) return { ok: false, message: ctx.t["err.invalid"] ?? "" };
  const name = c.body.replace(/@[A-Z][a-z]+ [A-Z]\.\s*/g, "").trim().slice(0, 120) || c.body.slice(0, 120);
  const { undo } = await writeWithEvents.insert(ctx, "tasks", { name, ownerId: ctx.me.id, status: "to_do", initiativeId: c.targetType === "initiative" ? c.targetId : null, createdBy: c.authorId }, { section: "tasks" });
  return { ok: true, message: fill(ctx.t["ib.toast.task"] ?? "", { name }), undo: signUndo({ kind: "ops", ops: undo }) };
}

/** Vote on a proposed decision (for, against, abstain). */
export async function voteDecision(slug: string, decisionId: string, vote: "for" | "against" | "abstain"): Promise<Result> {
  const ctx = await getCtx(slug);
  const v = z.enum(["for", "against", "abstain"]).safeParse(vote);
  const [d] = await db.select().from(decisions).where(and(eq(decisions.orgId, ctx.org.id), eq(decisions.id, decisionId)));
  if (!d || !v.success || d.status !== "proposed") return { ok: false, message: ctx.t["err.invalid"] ?? "" };
  const ops = await writeWithEvents.update(ctx, "decisions", decisionId, { votes: { ...d.votes, [ctx.me.id]: v.data } }, { section: "decisions" });
  return { ok: true, message: fill(ctx.t["ib.toast.voted"] ?? "", { name: d.title }), undo: signUndo({ kind: "ops", ops }) };
}
