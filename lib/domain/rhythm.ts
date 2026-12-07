// Wave 6 rules: 13-week operating rhythm, day load against capacity, issue ranking, weekly scorecard. Pure functions.
import type { Status } from "./enums";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const mondayOf = (d: Date) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };

/** The 13 weeks (Mondays) of the quarter containing `now`. */
export function quarterWeeks(now = new Date()): string[] {
  const q = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
  const start = mondayOf(q);
  return Array.from({ length: 13 }, (_, i) => iso(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i * 7)));
}
/** Index of the week (from `weeks`) a date falls in, or -1. */
export function weekOf(date: string, weeks: string[]): number {
  const m = iso(mondayOf(new Date(date)));
  return weeks.indexOf(m);
}
/** The five working days (Mon–Fri) of this week — or of next week on a Saturday or Sunday. */
export function workWeek(now = new Date()): string[] {
  const weekend = now.getDay() === 0 || now.getDay() === 6;
  const m = mondayOf(weekend ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2) : now);
  return Array.from({ length: 5 }, (_, i) => iso(new Date(m.getFullYear(), m.getMonth(), m.getDate() + i)));
}

/** Planned hours per day against capacity; over = above capacity. */
export function dayLoad(days: string[], tasks: { plannedOn: string | null; estimate: number | null }[], capacity: number) {
  return days.map((day) => {
    const hours = tasks.filter((t) => t.plannedOn === day).reduce((s, t) => s + (t.estimate ?? 1), 0);
    return { day, hours, capacity, over: hours > capacity };
  });
}

/** Open issues first, highest rank first, then most votes. */
/** Issues in order (prototype issRank): open first; then priority 1–3 (0 = not set, last); then most votes; then oldest. */
export function sortIssues<I extends { status: "open" | "solved"; rank: number; votes: string[]; at?: number }>(list: I[]): I[] {
  const pr = (r: number) => (r > 0 ? r : 9);
  return [...list].sort((a, b) => (a.status === b.status ? 0 : a.status === "open" ? -1 : 1) || pr(a.rank) - pr(b.rank) || b.votes.length - a.votes.length || (a.at ?? 0) - (b.at ?? 0));
}

/** Weekly scorecard cells from a KPI's history (last N values): hit when on the right side of target. */
export function scorecardRow(k: { history: number[]; target: number; direction: "up" | "down" }, weeks: number): { value: number | null; status: Status }[] {
  const vals = k.history.slice(-weeks);
  const pad: (number | null)[] = [...Array(Math.max(0, weeks - vals.length)).fill(null), ...vals];
  return pad.map((v) => ({ value: v, status: v === null ? "not_started" : (k.direction === "up" ? v >= k.target : v <= k.target) ? "on_track" : "off_track" }));
}

/** A meeting's rating: the average of everyone's 1–10 scores, one decimal; null when nobody rated it. */
export function meetingRating(r: Record<string, number>): number | null {
  const v = Object.values(r);
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
}
