// Reports (F11): check-in discipline, trends, rollups by pillar and team, cycle comparison, CSV. Pure functions.
import { avgProgress, health, type CheckIn, type Kr, type Tone } from "./okr";

/** Share (0–100) of these key results with a check-in (a skipped week counts) in `week`; null when there are none. */
/** Team completion this week (F6): how many of the key results have a check-in (or a skip) this week, e.g. "6 of 8". */
export function weekCompletion(krs: Kr[], checkIns: CheckIn[], week: string): { done: number; total: number } {
  const ids = new Set(krs.map((k) => k.id));
  return { done: new Set(checkIns.filter((c) => c.week === week && ids.has(c.keyResultId)).map((c) => c.keyResultId)).size, total: ids.size };
}

export function checkInRate(krs: Kr[], checkIns: CheckIn[], week: string): number | null {
  if (!krs.length) return null;
  const ids = new Set(krs.map((k) => k.id));
  const done = new Set(checkIns.filter((c) => c.week === week && ids.has(c.keyResultId)).map((c) => c.keyResultId));
  return Math.round((done.size / krs.length) * 100);
}

/** Heat-map colour of a check-in rate: 80+ good, 50+ watch, below 50 poor. */
export const rateTone = (r: number | null): Tone => (r === null ? "ns" : r >= 80 ? "on" : r >= 50 ? "risk" : "off");

/** Mean of the rates that exist (null when none). */
export const meanRate = (rs: (number | null)[]) => { const v = rs.filter((x): x is number => x !== null); return v.length ? Math.round(v.reduce((s, x) => s + x, 0) / v.length) : null; };

/** One group's line (a team, a pillar, a period): progress, health and check-in rates as of `week`, over `weeks`. */
export function rollup(krs: Kr[], checkIns: CheckIn[], week: string, weeks: string[]) {
  const h = health(krs, checkIns, week);
  const rates = weeks.map((w) => checkInRate(krs, checkIns, w));
  return { krs: krs.length, progress: avgProgress(krs, checkIns, week), health: h, onShare: h.total ? Math.round((h.on / h.total) * 100) : null, rate: checkInRate(krs, checkIns, week), rates, avgRate: meanRate(rates) };
}

/** RFC 4180 CSV: fields with a comma, quote or line break are quoted; quotes doubled. Leading = + - @ get a ' so spreadsheets do not run them. */
export function toCsv(rows: (string | number | null | undefined)[][]): string {
  const cell = (v: string | number | null | undefined) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (typeof v === "string" && /^[=+\-@]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

/** P4 "nudge others": the people who still have key results due this week, except the one nudging. */
export const nudgeTargets = (members: { id: string; due: number }[], meId: string) => members.filter((m) => m.due > 0 && m.id !== meId).map((m) => m.id);

/** The report filters (F11): search, owner, strategic priority, status and objective type, on the line with search. Empty = all. */
export type ReportFilter = { q?: string; owner?: string; priority?: string; status?: string; type?: string };
export const REPORT_FILTER_KEYS = ["owner", "priority", "status", "type"] as const;

/** Keeps the key results that match every filter. `priority` "none" keeps the ones without a priority. */
export function matchesReport(k: { title: string; objective: string; ownerId: string | null; status: string | null; kind: string; pillarId: string | null }, f: ReportFilter): boolean {
  const q = f.q?.trim().toLowerCase();
  if (q && !`${k.title} ${k.objective}`.toLowerCase().includes(q)) return false;
  if (f.owner && k.ownerId !== f.owner) return false;
  if (f.status && (k.status ?? "none") !== f.status) return false;
  if (f.type && k.kind !== f.type) return false;
  if (f.priority && (k.pillarId ?? "none") !== f.priority) return false;
  return true;
}

/** F11: the annotations that show on a chart for a unit: org-wide ones and those of the unit or a unit above it. */
export function annotationsFor<A extends { unitId: string | null }>(anns: A[], unitId: string, units: { id: string; parentId: string | null }[]): A[] {
  const up = new Set<string>();
  for (let u: string | null = unitId; u && !up.has(u); u = units.find((x) => x.id === u)?.parentId ?? null) up.add(u);
  return anns.filter((a) => !a.unitId || up.has(a.unitId));
}
/** F11: an annotation needs a date (YYYY-MM-DD) and a short label. */
export const annotationError = (a: { on: string; label: string }) => (!/^\d{4}-\d{2}-\d{2}$/.test(a.on) ? "annotate.err.date" : a.label.trim().length < 2 || a.label.trim().length > 60 ? "annotate.err.label" : null);

/** F11: the one-line summary of a saved report for its weekly email, from the overview tiles ("Average progress: 52% · On track: 9 of 14 on track · …"). */
export function reportSummary(tiles: { question: string; answer: string }[]): string {
  return tiles.map((x) => `${x.question}: ${x.answer}`).join(" · ");
}
