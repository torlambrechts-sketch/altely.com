// Progress vs pace (prototype selPanel / "Progress vs pace"): how far an item is against how much of the current quarter has gone.

const DAY = 86_400_000;
const utc = (d: string) => Date.parse(`${d}T00:00:00Z`);

/** The quarter a date (YYYY-MM-DD) falls in: first and last day. */
export function quarterOf(date: string) {
  const [y, m] = date.split("-").map(Number) as [number, number];
  const q = Math.floor((m - 1) / 3);
  const start = new Date(Date.UTC(y, q * 3, 1)), end = new Date(Date.UTC(y, q * 3 + 3, 0));
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}

/** Share of a period that has gone by on `today` (0–100). */
export function timeUsed(start: string, end: string, today: string) {
  const total = utc(end) - utc(start) + DAY;
  return Math.max(0, Math.min(100, Math.round(((utc(today) - utc(start) + DAY) / total) * 100)));
}

/** Progress against pace: points ahead (positive) or behind (negative). */
export function pace(progress: number, today: string, period = quarterOf(today)) {
  const used = timeUsed(period.start, period.end, today);
  return { progress, used, delta: progress - used };
}
