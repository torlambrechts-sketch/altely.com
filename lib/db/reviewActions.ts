"use server";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { periods, sessionIdeas, sessionVotes, publishedReviews, people } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { getPeriods } from "./periods";
import { getUnits } from "./queries";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { notify } from "./notify";
import { canPublishReview, reviewIsEmpty, sessionSummary, reviewMoveError, REVIEW_STATES, decisionItems, canRunReviewTimer } from "@/lib/domain/reviews";
import { canCreateObjective } from "@/lib/domain/okrEdit";
import { ancestors } from "@/lib/domain/approval";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
const Lines = z.array(z.string().trim().min(1).max(400)).max(30);
const Review = z.object({ moved: Lines, atRisk: Lines, decisions: Lines });

/** Publish the mid-cycle review (F10, AC24): the summary is kept as it is now, shown in Reports and to board viewers. Leads and admins; Undo. */
export async function publishReview(slug: string, periodId: string, input: z.input<typeof Review>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  if (!canPublishReview(ctx.actor)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const v = Review.safeParse(input);
  if (!v.success || reviewIsEmpty(v.data)) return { ok: false, message: t("review.err.empty") };
  const [p] = await db.select({ id: periods.id, label: periods.label }).from(periods).where(and(eq(periods.orgId, ctx.org.id), eq(periods.id, periodId)));
  if (!p) return { ok: false, message: t("checkin.err.notFound") };
  const r = await writeWithEvents.insert(ctx, "publishedReviews", { periodId: p.id, ...v.data, publishedBy: ctx.me.id }, { section: "review" });
  return { ok: true, message: t("review.toast.published", { period: p.label }), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

/** Step 5 of the planning session (AC25): submit. The ideas, their votes and what became of each are stored with the session, and the approver is told. */
export async function submitSession(slug: string, unitId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  if (!canCreateObjective(ctx.actor, unitId)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const next = (await getPeriods(ctx.org.id)).find((p) => p.state === "next");
  if (!next) return { ok: false, message: t("approval.noNext") };
  const units = await getUnits(ctx.org.id);
  const unit = units.find((u) => u.id === unitId);
  if (!unit) return { ok: false, message: t("checkin.err.notFound") };
  const ideas = await db.select().from(sessionIdeas).where(and(eq(sessionIdeas.orgId, ctx.org.id), eq(sessionIdeas.periodId, next.id), eq(sessionIdeas.unitId, unitId)));
  if (!ideas.length) return { ok: false, message: t("session.err.noIdeas") };
  const votes = await db.select({ ideaId: sessionVotes.ideaId }).from(sessionVotes).where(inArray(sessionVotes.ideaId, ideas.map((i) => i.id)));
  const summary = sessionSummary(ideas.map((i) => ({ title: i.title, votes: votes.filter((v) => v.ideaId === i.id).length, objectiveId: i.objectiveId })));
  const r = await writeWithEvents.insert(ctx, "sessionRecords", { periodId: next.id, unitId, submittedBy: ctx.me.id, ideas: summary }, { section: "okrs", unitId });
  const approver = ancestors(units, unitId).map((id) => units.find((u) => u.id === id)?.leadId).find((x) => !!x && x !== ctx.me.id);
  await notify(ctx.org.id, [approver], "review", { title: t("session.n.submitted", { team: unit.name, n: summary.filter((i) => i.objectiveId).length, period: next.label }), link: "execution?tab=planning" }, ctx.me.id);
  return { ok: true, message: t("session.toast.submitted", { team: unit.name }), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

const getReview = async (ctx: Ctx, id: string) => (await db.select().from(publishedReviews).where(and(eq(publishedReviews.orgId, ctx.org.id), eq(publishedReviews.id, String(id ?? "")))))[0];

/** F10: keep the drafted review as a Draft to schedule and hold later. Leads and admins; Undo. */
export async function saveReviewDraft(slug: string, periodId: string, input: z.input<typeof Review>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  if (!canPublishReview(ctx.actor)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const v = Review.safeParse(input);
  if (!v.success || reviewIsEmpty(v.data)) return { ok: false, message: t("review.err.empty") };
  const [p] = await db.select({ id: periods.id }).from(periods).where(and(eq(periods.orgId, ctx.org.id), eq(periods.id, periodId)));
  if (!p) return { ok: false, message: t("checkin.err.notFound") };
  const r = await writeWithEvents.insert(ctx, "publishedReviews", { periodId: p.id, ...v.data, state: "draft", publishedBy: ctx.me.id }, { section: "review" });
  return { ok: true, message: t("review.toast.saved"), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

/** F10: Schedule (with a date), mark Held, or Publish a saved review. Leads and admins; Undo. */
export async function moveReview(slug: string, id: string, to: string, on?: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  if (!canPublishReview(ctx.actor)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const r = await getReview(ctx, id);
  if (!r || !(REVIEW_STATES as readonly string[]).includes(to)) return { ok: false, message: t("checkin.err.notFound") };
  const err = reviewMoveError(r.state, to as (typeof REVIEW_STATES)[number], { on, today: new Date().toISOString().slice(0, 10) });
  if (err) return { ok: false, message: t(err) };
  const ops = await writeWithEvents.update(ctx, "publishedReviews", r.id, { state: to as (typeof REVIEW_STATES)[number], ...(to === "scheduled" ? { scheduledOn: on } : {}), ...(to === "published" ? { publishedBy: ctx.me.id } : {}) }, { section: "review" });
  return { ok: true, message: t(to === "published" ? "review.toast.publishedSaved" : `review.toast.${to}`, { date: on ?? "" }), undo: signUndo({ kind: "ops", ops }) };
}

/** F10 live review: take the scribe role (anyone who may publish). */
export async function takeScribe(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const r = await getReview(ctx, id);
  if (!r || r.state === "published") return { ok: false, message: t("checkin.err.notFound") };
  if (!canPublishReview(ctx.actor)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const ops = await writeWithEvents.update(ctx, "publishedReviews", r.id, { scribeId: ctx.me.id }, { section: "review" });
  return { ok: true, message: t("review.toast.scribe"), undo: signUndo({ kind: "ops", ops }) };
}

const REVIEW_ITEM_MIN = 5;
/** F10 live review: start an agenda item's timer for everyone in the review (the heartbeat shares it). Undo. */
export async function startReviewItem(slug: string, id: string, item: number): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const r = await getReview(ctx, id);
  if (!r || r.state === "published") return { ok: false, message: t("checkin.err.notFound") };
  if (!canRunReviewTimer(ctx.actor, ctx.me.id, r.scribeId) || !Number.isInteger(item) || item < 0 || item > 200) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const ops = await writeWithEvents.update(ctx, "publishedReviews", r.id, { timerItem: item, timerEndsAt: new Date(Date.now() + REVIEW_ITEM_MIN * 60_000) }, { section: "review" });
  return { ok: true, message: t("review.toast.timer", { n: item + 1 }), undo: signUndo({ kind: "ops", ops }) };
}

const Decision = z.object({ text: z.string().trim().min(1).max(400), ownerId: z.string().nullable().transform((v) => v || null), dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().or(z.literal("")).transform((v) => v || null), done: z.boolean().default(false) });
/** F10: the scribe (or a lead/admin) adds a decision, or sets one's owner, due date and Open/Done (`index` null adds). Undo. */
export async function saveDecision(slug: string, id: string, index: number | null, input: z.input<typeof Decision>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const r = await getReview(ctx, id);
  if (!r) return { ok: false, message: t("checkin.err.notFound") };
  if (!(r.scribeId === ctx.me.id || canPublishReview(ctx.actor))) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const v = Decision.safeParse(input);
  if (!v.success) return { ok: false, message: t("review.err.decision") };
  if (v.data.ownerId && !(await db.select({ id: people.id }).from(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, v.data.ownerId)))).length) return { ok: false, message: t("okrEdit.err.invalid") };
  const list = decisionItems(r.decisions, r.items);
  if (index === null) list.push(v.data); else if (list[index]) list[index] = v.data; else return { ok: false, message: t("checkin.err.notFound") };
  const ops = await writeWithEvents.update(ctx, "publishedReviews", r.id, { decisions: list.map((x) => x.text), items: list.map(({ ownerId, dueOn, done }) => ({ ownerId, dueOn, done })) }, { section: "review" });
  return { ok: true, message: t(index === null ? "review.toast.decisionAdded" : "review.toast.decisionSaved"), undo: signUndo({ kind: "ops", ops }) };
}
