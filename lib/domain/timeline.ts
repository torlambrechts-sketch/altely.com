// Timeline view (F2, AC28): objectives as bars across the period, from the period start to their due date.
const DAY = 86_400_000;
const ms = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
export const isoDay = (t: number) => new Date(t).toISOString().slice(0, 10);

/** The period's last day (start + weeks × 7 − 1). */
export const periodEnd = (start: string, weeks: number) => isoDay(ms(start) + (weeks * 7 - 1) * DAY);

/** Bar position in percent of the period: left edge at the start, right edge at the end of the due day. */
export function span(start: string, end: string, due: string) {
  const total = ms(end) - ms(start) + DAY;
  const right = Math.min(Math.max(ms(due) - ms(start) + DAY, DAY), total);
  return { left: 0, width: Math.round((right / total) * 1000) / 10 };
}

/** The day at a point of the bar track (0–1), clamped to the period. */
export function dateAt(start: string, end: string, frac: number) {
  const days = Math.round((ms(end) - ms(start)) / DAY);
  return isoDay(ms(start) + Math.round(Math.min(Math.max(frac, 0), 1) * days) * DAY);
}

/** A due date must be a real day inside the period. Returns a strings key or null. */
export function dueError(due: string, start: string, end: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due) || Number.isNaN(ms(due))) return "timeline.err.date";
  return due < start || due > end ? "timeline.err.outside" : null;
}

/** Move a due date by n days, kept inside the period (keyboard on the bar's end). */
export const nudge = (due: string, n: number, start: string, end: string) => { const d = isoDay(ms(due) + n * DAY); return d < start ? start : d > end ? end : d; };

/** An objective's bar colour from its key results: off track if any is, else at risk if any is, else on track; none checked in = not started. */
export function objectiveTone(statuses: (string | null)[]): "on" | "risk" | "off" | "done" | "ns" {
  const s = statuses.filter(Boolean);
  if (!s.length) return "ns";
  if (s.includes("off_track")) return "off";
  if (s.includes("at_risk")) return "risk";
  return s.every((x) => x === "completed") ? "done" : "on";
}

/** Month ticks inside the period: the first day of each month after the start, plus the start itself. */
export function monthTicks(start: string, end: string) {
  const out = [{ at: start, label: new Date(`${start}T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", day: "numeric", timeZone: "UTC" }) }];
  const d = new Date(`${start}T00:00:00Z`); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 1);
  for (; isoDay(d.getTime()) <= end; d.setUTCMonth(d.getUTCMonth() + 1)) out.push({ at: isoDay(d.getTime()), label: d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }) });
  return out;
}
