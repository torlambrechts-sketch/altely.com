"use server";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { periods, sessionIdeas, sessionVotes } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { getPeriods } from "./periods";
import { getUnits } from "./queries";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { notify } from "./notify";
import { canPublishReview, reviewIsEmpty, sessionSummary } from "@/lib/domain/reviews";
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
