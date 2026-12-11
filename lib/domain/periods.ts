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
