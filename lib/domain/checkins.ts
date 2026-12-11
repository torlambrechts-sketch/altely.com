// Check-ins (F6): back-dated check-ins (AC6) and the Submit all summary (AC5).
export const MAX_BACKDATE_DAYS = 14;
const DAY = 86_400_000;

/** A back-dated check-in may be up to 14 days back and never in the future. Returns a strings key or null. */
export function backdateError(effectiveOn: string, today: Date): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveOn)) return "checkin.err.date";
  const d = Date.parse(`${effectiveOn}T00:00:00Z`);
  const t0 = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  if (Number.isNaN(d) || d > t0) return "checkin.err.future";
  if ((t0 - d) / DAY > MAX_BACKDATE_DAYS) return "checkin.err.tooOld";
  return null;
}

/** "4 updated, 1 no change": rows where the value changed against the last value, and rows that kept it. */
export function submitSummary(rows: { value: number; last: number | null }[]) {
  const same = rows.filter((r) => r.last !== null && r.value === r.last).length;
  return { updated: rows.length - same, same };
}

/** Team check-in mode (F6): the key results not checked in this week first, then the rest, each group in its own order. */
export function teamWalk<K extends { checkedInThisWeek: boolean }>(krs: K[]): K[] {
  return [...krs.filter((k) => !k.checkedInThisWeek), ...krs.filter((k) => k.checkedInThisWeek)];
}
