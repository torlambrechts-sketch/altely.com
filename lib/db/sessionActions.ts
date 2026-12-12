"use server";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { sessionIdeas, sessionVotes, confidenceVotes, members, keyResults, objectives, people, sessionTimers } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { getPeriods } from "./periods";
import { getUnits } from "./queries";
import { notify } from "./notify";
import { ancestors } from "@/lib/domain/approval";
import { canJoinSession, voteError, mergeVotes } from "@/lib/domain/session";
import { canFacilitate } from "@/lib/domain/presence";
import { canCreateObjective } from "@/lib/domain/okrEdit";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
const ok = (ctx: Ctx, key: string, v: Record<string, string | number>, ops: UndoOp[]): Result => ({ ok: true, message: tr(ctx)(key, v), undo: signUndo({ kind: "ops", ops }) });

/** May the viewer take part in this unit's session? */
async function joins(ctx: Ctx, unitId: string) {
  const [units, ms] = await Promise.all([getUnits(ctx.org.id), db.select({ unitId: members.unitId }).from(members).where(and(eq(members.orgId, ctx.org.id), eq(members.personId, ctx.me.id)))]);
  return units.some((u) => u.id === unitId) && canJoinSession(ctx.actor, unitId, ms.map((m) => m.unitId), ancestors(units, unitId));
}
const nextPeriod = async (ctx: Ctx) => (await getPeriods(ctx.org.id)).find((p) => p.state === "next") ?? null;
const getIdea = async (ctx: Ctx, id: string) => (await db.select().from(sessionIdeas).where(and(eq(sessionIdeas.orgId, ctx.org.id), eq(sessionIdeas.id, id))))[0];

/** Step 2: add a candidate objective to the ideas board. */
export async function addIdea(slug: string, unitId: string, title: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = z.string().trim().min(1).max(120).safeParse(title);
  if (!v.success) return { ok: false, message: t("session.err.title") };
  const next = await nextPeriod(ctx);
  if (!next) return { ok: false, message: t("approval.noNext") };
  if (!(await joins(ctx, unitId))) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const r = await writeWithEvents.insert(ctx, "sessionIdeas", { periodId: next.id, unitId, title: v.data, authorId: ctx.me.id }, { section: "okrs", unitId });
  return ok(ctx, "session.toast.idea", { title: v.data }, r.undo);
}

/** Step 3: dot vote on an idea, or take the vote back. 3 votes per person per session. */
export async function toggleVote(slug: string, ideaId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const idea = await getIdea(ctx, ideaId);
  if (!idea || !(await joins(ctx, idea.unitId))) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const siblings = (await db.select({ id: sessionIdeas.id }).from(sessionIdeas).where(and(eq(sessionIdeas.orgId, ctx.org.id), eq(sessionIdeas.periodId, idea.periodId), eq(sessionIdeas.unitId, idea.unitId)))).map((x) => x.id);
  const mine = await db.select().from(sessionVotes).where(and(eq(sessionVotes.personId, ctx.me.id), inArray(sessionVotes.ideaId, siblings)));
  const here = mine.find((v) => v.ideaId === ideaId);
  if (here) {
    const ops = await writeWithEvents.remove(ctx, "sessionVotes", here.id, [], { unitId: idea.unitId });
    return ok(ctx, "session.toast.unvoted", { title: idea.title }, ops);
  }
  const err = voteError(mine.length, false); if (err) return { ok: false, message: t(err) };
  const r = await writeWithEvents.insert(ctx, "sessionVotes", { ideaId, personId: ctx.me.id }, { unitId: idea.unitId });
  return ok(ctx, "session.toast.voted", { title: idea.title }, r.undo);
}

/** Step 3 → 4: a top idea becomes a draft objective in the next period, with an owner chosen in the room. Leads and admins. */
export async function ideaToObjective(slug: string, ideaId: string, ownerId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const idea = await getIdea(ctx, ideaId);
  if (!idea || idea.objectiveId) return { ok: false, message: t("checkin.err.notFound") };
  if (!canCreateObjective(ctx.actor, idea.unitId)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const [owner] = await db.select({ id: people.id }).from(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, ownerId)));
  const r = await writeWithEvents.insert(ctx, "objectives", { unitId: idea.unitId, title: idea.title, ownerId: owner?.id ?? null, periodId: idea.periodId, approval: "draft", sort: 900 }, { section: "okrs", unitId: idea.unitId });
  const ops = await writeWithEvents.update(ctx, "sessionIdeas", idea.id, { objectiveId: r.id }, { unitId: idea.unitId });
  // AC25: the new owner hears about it (not when they made it themselves).
  await notify(ctx.org.id, [owner?.id], "review", { title: t("session.n.owner", { title: idea.title }), link: `execution?tab=planning&open=obj:${r.id}` }, ctx.me.id);
  return ok(ctx, "session.toast.objective", { title: idea.title }, [...ops, ...r.undo]);
}

/** Step 2: merge a duplicate idea into another (leads, admins or the facilitator). Its votes move over; Undo brings both back. */
export async function mergeIdeas(slug: string, fromId: string, intoId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const [from, into] = [await getIdea(ctx, fromId), await getIdea(ctx, intoId)];
  if (!from || !into || from.id === into.id || from.unitId !== into.unitId || from.periodId !== into.periodId || from.objectiveId || into.objectiveId) return { ok: false, message: t("checkin.err.notFound") };
  const [timer] = await db.select({ f: sessionTimers.facilitatorId }).from(sessionTimers).where(and(eq(sessionTimers.orgId, ctx.org.id), eq(sessionTimers.periodId, from.periodId), eq(sessionTimers.unitId, from.unitId)));
  if (!canFacilitate(canCreateObjective(ctx.actor, from.unitId), ctx.me.id, timer?.f)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const votes = await db.select().from(sessionVotes).where(inArray(sessionVotes.ideaId, [from.id, into.id]));
  const plan = mergeVotes(votes.filter((v) => v.ideaId === from.id), votes.filter((v) => v.ideaId === into.id).map((v) => v.personId));
  const voteOps: UndoOp[] = [];
  for (const id of plan.drop) voteOps.push(...(await writeWithEvents.remove(ctx, "sessionVotes", id, [], { unitId: from.unitId })));
  for (const id of plan.move) voteOps.push(...(await writeWithEvents.update(ctx, "sessionVotes", id, { ideaId: into.id }, { unitId: from.unitId })));
  const ideaOps = await writeWithEvents.remove(ctx, "sessionIdeas", from.id, [], { unitId: from.unitId });
  // Undo brings the idea back first, then its votes.
  return ok(ctx, "session.toast.merged", { from: from.title, into: into.title }, [...ideaOps, ...voteOps]);
}

/** Step 4: the confidence poll; each participant votes 1–10 on a draft key result's target (a new vote replaces the old). */
export async function voteConfidence(slug: string, krId: string, value: number): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = z.number().int().min(1).max(10).safeParse(value);
  if (!v.success) return { ok: false, message: t("session.err.poll") };
  const [k] = await db.select({ id: keyResults.id, unitId: keyResults.unitId, title: keyResults.title, periodId: objectives.periodId }).from(keyResults).innerJoin(objectives, eq(objectives.id, keyResults.objectiveId)).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, ctx.org.id), eq(keyResults.id, krId)));
  const next = await nextPeriod(ctx);
  if (!k || !next || k.periodId !== next.id || !(await joins(ctx, k.unitId))) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const [old] = await db.select().from(confidenceVotes).where(and(eq(confidenceVotes.keyResultId, krId), eq(confidenceVotes.personId, ctx.me.id)));
  const ops = old ? await writeWithEvents.update(ctx, "confidenceVotes", old.id, { value: v.data }, { unitId: k.unitId })
    : (await writeWithEvents.insert(ctx, "confidenceVotes", { keyResultId: krId, personId: ctx.me.id, value: v.data }, { unitId: k.unitId })).undo;
  return ok(ctx, "session.toast.poll", { kr: k.title, n: v.data }, ops);
}
