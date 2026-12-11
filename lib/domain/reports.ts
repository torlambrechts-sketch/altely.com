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
