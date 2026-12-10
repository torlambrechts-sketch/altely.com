"use server";
// Drafted OKRs and review summaries (F8, F10, F11). Read-only: nothing is saved until a person accepts the draft.
import { z } from "zod";
import { getCtx } from "./context";
import { fill } from "@/lib/domain/format";
import { reportReview } from "./reports";
import { aiJson } from "@/lib/ai/claude";
import { draftOkr, draftReview, OkrDraft, MAX_GOAL, type OkrDraftT, type ReviewDraft } from "@/lib/domain/drafts";
import { canCreateObjective } from "@/lib/domain/okrEdit";

type Out<T> = { ok: true; draft: T; source: "ai" | "rules" } | { ok: false; message: string };

export async function draftObjective(slug: string, unitId: string, goal: string): Promise<Out<OkrDraftT>> {
  const ctx = await getCtx(slug); const t = (k: string) => fill(ctx.t[k] ?? k);
  const g = z.string().trim().min(3).max(MAX_GOAL).safeParse(goal);
  if (!g.success) return { ok: false, message: t("drafts.err.goal") };
  if (!canCreateObjective(ctx.actor, unitId)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const ai = await aiJson(OkrDraft,
    "You help teams write OKRs. Write one outcome-focused objective (max 120 characters, no numbers) and 3 to 4 measurable key results. Key results measure outcomes, not tasks. Use format count, currency, percent or minutes. Leave the baseline to the team: set start to 0 unless a decrease is measured.",
    `Goal or strategic priority:\n${g.data}`);
  return ai ? { ok: true, draft: ai, source: "ai" } : { ok: true, draft: draftOkr(g.data), source: "rules" };
}

const ReviewSchema = z.object({ moved: z.array(z.string()).max(6), atRisk: z.array(z.string()).max(6), decisions: z.array(z.string()).max(5) });

export async function draftReviewSummary(slug: string, periodId?: string): Promise<Out<ReviewDraft>> {
  const ctx = await getCtx(slug);
  const d = await reportReview(ctx, periodId);
  const input = { week: d.week, weeks: d.weeks, expected: d.expected, objectives: d.objectives, moved: d.moved,
    attention: d.attention.map((a) => ({ title: a.title, owner: a.owner?.name ?? "", reasons: a.reasons, note: a.note })) };
  const rules = draftReview(input);
  const ai = await aiJson(ReviewSchema,
    "You draft a short OKR review for a leadership meeting in plain English. Three lists: what moved since last week, what is at risk and why (use the check-in notes), and the decisions needed. One sentence per item, no more than five items per list. Only use the facts given.",
    JSON.stringify({ ...input, ruleDraft: rules }));
  return ai ? { ok: true, draft: ai, source: "ai" } : { ok: true, draft: rules, source: "rules" };
}
