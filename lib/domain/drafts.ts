// Drafted text (F8 AI drafts, F10/F11 review and digest drafts). Rule-based by default: the server asks Claude instead when
// an API key is set (lib/ai.ts) and falls back to these rules when it is not or the call fails. Drafts are always marked
// as drafted in the UI until a person accepts them.
import { z } from "zod";
import { TEMPLATES, type TemplateKr } from "./templates";
import { KR_FORMATS, KR_DIRECTIONS } from "./enums";

export const MAX_GOAL = 300;

export const DraftKr = z.object({
  title: z.string().trim().min(1).max(120),
  format: z.enum(KR_FORMATS),
  target: z.number().finite(),
  start: z.number().finite().optional(),
  direction: z.enum(KR_DIRECTIONS).optional(),
});
export const OkrDraft = z.object({ objective: z.string().trim().min(1).max(120), krs: z.array(DraftKr).min(1).max(4) });
export type OkrDraftT = z.infer<typeof OkrDraft>;

const words = (s: string) => s.toLowerCase().match(/[a-z]{4,}/g) ?? [];
const STEMS = (s: string) => new Set(words(s).map((w) => w.slice(0, 5)));

/** Tidy a free-text goal into an objective title: first letter up, no trailing full stop, at most 120 characters. */
export function objectiveFrom(goal: string): string {
  const g = goal.trim().replace(/\s+/g, " ").replace(/[.!]+$/, "");
  return (g.charAt(0).toUpperCase() + g.slice(1)).slice(0, 120);
}

/** Rule-based OKR draft: the goal becomes the objective; the key results come from the closest library template. */
export function draftOkr(goal: string): OkrDraftT {
  const g = STEMS(goal);
  let best = TEMPLATES[0]!; let score = -1;
  for (const tpl of TEMPLATES) {
    const s = [...STEMS(`${tpl.title} ${tpl.krs.map((k) => k.title).join(" ")} ${tpl.fn}`)].filter((w) => g.has(w)).length;
    if (s > score) { best = tpl; score = s; }
  }
  const krs: TemplateKr[] = score > 0 ? best.krs : [
    { title: "Customers or users who reach the goal", format: "percent", target: 60 },
    { title: "Milestones delivered on time", format: "count", target: 4 },
    { title: "Satisfaction score from the people affected", format: "count", target: 8 },
  ];
  return { objective: objectiveFrom(goal), krs: krs.map((k) => ({ ...k, start: k.start ?? 0 })) };
}

export type ReviewInput = {
  week: number; weeks: number; expected: number;
  objectives: { title: string; unitName: string; progress: number; gap: number }[];
  attention: { title: string; owner: string; reasons: string[]; note?: string | null }[];
  moved: { title: string; from: number; to: number }[];
};
export type ReviewDraft = { moved: string[]; atRisk: string[]; decisions: string[] };

/** Rule-based review draft: what moved, what is at risk and why (with the latest check-in note), decisions needed. */
export function draftReview(d: ReviewInput): ReviewDraft {
  const moved = d.moved.filter((m) => m.to !== m.from).sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from)).slice(0, 5)
    .map((m) => `${m.title}: ${m.from}% → ${m.to}% (${m.to > m.from ? "+" : ""}${m.to - m.from} points)`);
  const atRisk = d.attention.slice(0, 5).map((a) => `${a.title} (${a.owner || "no owner"}): ${a.reasons.join(", ").toLowerCase()}${a.note ? `. Latest note: “${a.note}”` : ""}`);
  const behind = d.objectives.filter((o) => o.gap <= -15);
  const decisions = [
    ...behind.slice(0, 3).map((o) => `${o.title} (${o.unitName}) is ${-o.gap} points behind the expected ${d.expected}%: add help, cut scope or lower the target?`),
    ...(d.weeks - d.week <= 3 && behind.length ? ["Few weeks are left: agree which objectives to carry over to the next cycle."] : []),
  ];
  return { moved, atRisk, decisions };
}
