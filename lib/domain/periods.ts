// OKR periods (quarters): which one a page shows, which week counts for it, what may change, and starting the next one.
import { addWeeks } from "./okr";
import type { PeriodState } from "./enums";

export type PeriodRow = { id: string; label: string; startOn: string; weeks: number; state: PeriodState; /** A yearly cycle for company objectives (F1), next to the quarters. */ annual?: boolean };

/** The period asked for (by id), else the current one, else the latest. */
export function pickPeriod<P extends PeriodRow>(periods: P[], id?: string | null): P | null {
  const qs = periods.filter((p) => !p.annual);
  return periods.find((p) => p.id === id) ?? qs.find((p) => p.state === "current") ?? qs.find((p) => p.state === "closing") ?? [...qs].sort((a, b) => b.startOn.localeCompare(a.startOn))[0] ?? null;
}

/** Last Monday of a period. */
export const lastWeek = (p: Pick<PeriodRow, "startOn" | "weeks">) => addWeeks(p.startOn, p.weeks - 1);

/** The week a period is judged at: this week for the current one, its last week once closed, its first week before it starts. */
export function evalWeek(p: PeriodRow, thisWeek: string): string {
  if (p.state === "closed" || p.state === "closing") return lastWeek(p) < thisWeek ? lastWeek(p) : thisWeek;
  if (p.state === "next") return p.startOn;
  return thisWeek;
}

/** AC49: the period a planning session looks back on — the current (or closing) quarter being finished; the last closed one only when there is none. */
export function lookBackPeriod<P extends PeriodRow>(periods: P[]): P | null {
  const qs = periods.filter((p) => !p.annual);
  const running = qs.find((p) => p.state === "current") ?? qs.find((p) => p.state === "closing");
  return running ?? [...qs].filter((p) => p.state === "closed").sort((a, b) => b.startOn.localeCompare(a.startOn))[0] ?? null;
}

/** Closed periods are history: no check-ins, follow-ups or edits. */
export const isOpen = (p: Pick<PeriodRow, "state"> | null | undefined) => !p || p.state !== "closed";

/** Check-ins go into the current period only (objectives without a period count as current). */
export const takesCheckIns = (p: Pick<PeriodRow, "state"> | null | undefined) => !p || p.state === "current";

/** "Q2 FY27" → "Q3 FY27"; "Q4 FY27" → "Q1 FY28". Anything else gets " (next)". */
export function nextLabel(label: string): string {
  const m = /^Q([1-4])(\s*FY)(\d+)$/.exec(label.trim());
  if (!m) return `${label} (next)`;
  const q = Number(m[1]); const fy = Number(m[3]);
  return q === 4 ? `Q1${m[2]}${String(fy + 1).padStart(m[3]!.length, "0")}` : `Q${q + 1}${m[2]}${m[3]}`;
}

/** What "Start next period" changes: the current period closes, the next one becomes current (made if missing), and a new next one follows it. */
/** AC13: a period closes only when each of its objectives has a decision (Done, Carry over or Drop). Returns how many still need one. */
export const ungradedCount = (objs: { decision: string | null; deletedAt?: Date | null }[]) => objs.filter((o) => !o.deletedAt && !o.decision).length;

/** AC13 (v18): the teams with objectives still without a decision, most first, e.g. [{ name: "Finance", n: 2 }]. */
export function ungradedByTeam(objs: { unitId: string; decision: string | null }[], units: { id: string; name: string }[]): { name: string; n: number }[] {
  const n = new Map<string, number>();
  for (const o of objs) if (!o.decision) n.set(o.unitId, (n.get(o.unitId) ?? 0) + 1);
  return [...n].map(([id, c]) => ({ name: units.find((u) => u.id === id)?.name ?? "", n: c })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}

export function startNext(periods: PeriodRow[]): { close: string | null; promote: string | null; create: Omit<PeriodRow, "id">[] } {
  const qs = periods.filter((p) => !p.annual);
  const cur = qs.find((p) => p.state === "current") ?? qs.find((p) => p.state === "closing") ?? null;
  const next = qs.find((p) => p.state === "next") ?? null;
  const create: Omit<PeriodRow, "id">[] = [];
  let becomes: Omit<PeriodRow, "id" | "state"> | null = next;
  if (!next) {
    if (!cur) return { close: null, promote: null, create: [] };
    becomes = { label: nextLabel(cur.label), startOn: addWeeks(cur.startOn, cur.weeks), weeks: cur.weeks };
    create.push({ ...becomes, state: "current" });
  }
  create.push({ label: nextLabel(becomes!.label), startOn: addWeeks(becomes!.startOn, becomes!.weeks), weeks: becomes!.weeks, state: "next" });
  return { close: cur?.id ?? null, promote: next?.id ?? null, create };
}

/** "Start closing" (F1): the current quarter moves to Closing; grading stays open, check-ins lock. */
export const closingCandidate = (periods: PeriodRow[]) => periods.find((p) => !p.annual && p.state === "current") ?? null;

/** A new annual cycle (F1): the fiscal year of the current quarter ("Q2 FY27" → "FY27"), from that quarter's start for 52 weeks. Null when one is already running. */
export function annualCycle(periods: PeriodRow[]): Omit<PeriodRow, "id"> | null {
  if (periods.some((p) => p.annual && p.state !== "closed")) return null;
  const cur = periods.find((p) => !p.annual && p.state === "current");
  if (!cur) return null;
  const fy = /FY\s*\d+/.exec(cur.label)?.[0] ?? `${cur.startOn.slice(0, 4)}`;
  return { label: fy, startOn: cur.startOn, weeks: 52, state: "current", annual: true };
}

const DAY_MS = 86400000;
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);

/** The countdown chip next to the period (F1): "Planning closes in 4 days", "12 days left", "Check-ins lock in 3 days". Null when closed. */
export function countdown(p: PeriodRow, today: string): { key: "planning" | "left" | "overdue" | "locks" | "grading"; days: number } | null {
  const end = addWeeks(p.startOn, p.weeks);
  if (p.state === "next") return { key: "planning", days: Math.max(0, daysBetween(today, p.startOn)) };
  if (p.state === "current") { const d = daysBetween(today, end); return d >= 0 ? { key: "left", days: d } : { key: "overdue", days: -d }; }
  if (p.state === "closing") { const d = daysBetween(today, addWeeks(end, 1)); return d >= 0 ? { key: "locks", days: d } : { key: "grading", days: 0 }; }
  return null;
}

/** Auto-Closing (F1): current quarters whose end date has passed move to Closing (the daily job). */
export const dueToClose = (periods: PeriodRow[], today: string) => periods.filter((p) => !p.annual && p.state === "current" && addWeeks(p.startOn, p.weeks) <= today).map((p) => p.id);
