// Plan overview (prototype planOverview, planWeeks, ovWeekBars): weekly buckets, the delivered line and the expected pace.
import type { Status } from "./enums";

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const utc = (d: string) => Date.parse(`${d}T00:00:00Z`);

/** Monday of the week a date falls in. */
export function mondayOf(date: string) {
  const t = utc(date);
  const dow = (new Date(t).getUTCDay() + 6) % 7;
  return iso(t - dow * DAY);
}

/** The last `n` weeks up to `today`, oldest first: each is the 7 days ending on its `end` (prototype planWeeks). */
export function lastWeeks(today: string, n = 9) {
  return Array.from({ length: n }, (_, i) => {
    const end = utc(today) - (n - 1 - i) * 7 * DAY;
    return { index: i + 1, start: iso(end - 6 * DAY), end: iso(end) };
  });
}

/** Check-ins per week by status: on track (and completed), at risk, off track. */
export function checkInsPerWeek(checkIns: { at: string; status: Status }[], today: string, n = 9) {
  return lastWeeks(today, n).map((w) => {
    const inW = checkIns.filter((c) => c.at >= w.start && c.at <= w.end);
    return { ...w, on: inW.filter((c) => c.status === "on_track" || c.status === "completed").length, risk: inW.filter((c) => c.status === "at_risk").length, off: inW.filter((c) => c.status === "off_track").length };
  });
}

/** Week of the quarter (1–13) for a date. */
export function weekOfQuarter(today: string) {
  const [y, m] = today.split("-").map(Number) as [number, number];
  const q0 = Date.UTC(y, Math.floor((m - 1) / 3) * 3, 1);
  return Math.min(13, Math.floor((utc(today) - q0) / (7 * DAY)) + 1);
}

/**
 * Plan delivered per week from snapshots (carrying the last known value forward; null before the first one),
 * with the current value as the last point, and the expected pace: a straight line from the first actual value
 * to where the quarter's time says the plan should be now (prototype: week/13 × 100).
 */
export function deliveredVsPace(snapshots: { week: string; progress: number }[], current: number, today: string, n = 9) {
  const weeks = lastWeeks(today, n);
  const sorted = [...snapshots].sort((a, b) => a.week.localeCompare(b.week));
  const actual = weeks.map((w, i) => {
    if (i === n - 1) return current;
    const known = sorted.filter((s) => s.week <= w.end);
    return known.length ? known[known.length - 1]!.progress : null;
  });
  const start = actual.find((v) => v != null) ?? current;
  const target = Math.round((weekOfQuarter(today) / 13) * 100);
  const expected = weeks.map((_, i) => Math.round(start + (target - start) * (i / (n - 1))));
  return { weeks, actual, expected, behind: target - current };
}
