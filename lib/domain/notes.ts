// Meetings › Notes (prototype nStat, nHas, nExc, nGroup, nSummary, mkSeed): pure rules for structured meeting notes and marks.
import type { NoteMark, NoteSection } from "@/db/schema";

export const MARK_KINDS = ["dec", "task", "info", "roll", "risk"] as const;
export type MarkKind = (typeof MARK_KINDS)[number];
export type NoteState = "shared" | "final" | "draft" | "missing" | "not_started";

export const hasNotes = (m: { noteSections: NoteSection[]; notes: string }) => m.noteSections.some((s) => s.body.trim()) || !!m.notes.trim();

/** Notes status: the stored status, else draft when something is written, missing for a past meeting, not started for a future one. */
export function noteState(m: { noteSections: NoteSection[]; notes: string; noteStatus: "draft" | "shared" | "final" | null; date: string }, today: string): NoteState {
  if (m.noteStatus) return m.noteStatus;
  return hasNotes(m) ? "draft" : m.date <= today ? "missing" : "not_started";
}

/** The first written section as "Heading: text", cut to n characters. */
export function excerpt(m: { noteSections: NoteSection[]; notes: string }, n: number) {
  const s = m.noteSections.find((x) => x.body.trim());
  const t = s ? `${s.heading}: ${s.body}` : m.notes;
  return t.length > n ? `${t.slice(0, n).trim()}…` : t;
}

/** Summary · first lines of the first two written sections (prototype nSummary). */
export const summary = (sections: NoteSection[]) => sections.filter((x) => x.body.trim()).slice(0, 2).map((x) => x.body.trim().split("\n")[0]).join(" ");

/** Reader groups: This week (last 7 days), then by month; later meetings are Coming up. Returns a key: "week", "soon" or "YYYY-MM". */
export function noteGroup(date: string, today: string) {
  const wk = new Date(Date.parse(`${today}T00:00:00Z`) - 6 * 864e5).toISOString().slice(0, 10);
  return date > today ? "soon" : date >= wk ? "week" : date.slice(0, 7);
}

/** Marks read from section headings (prototype mkSeed): sentences under decision / action / risk headings become marks. */
export function deriveMarks(sections: NoteSection[], id: () => string): NoteMark[] {
  const rules: [RegExp, MarkKind][] = [[/decision|decided|agreed/i, "dec"], [/action|next step|commitment|follow/i, "task"], [/risk|blocker|watch/i, "risk"]];
  const out: NoteMark[] = [];
  for (const s of sections) {
    const r = rules.find(([re]) => re.test(s.heading));
    if (!r || !s.body) continue;
    s.body.split(/(?<=\.)\s+|\n/).map((x) => x.trim().replace(/\.$/, "")).filter((x) => x.length > 12).slice(0, 3)
      .forEach((text) => { if (!out.some((m) => m.text === text)) out.push({ id: id(), kind: r[1], text, section: s.heading }); });
  }
  return out;
}
