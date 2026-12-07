// Weekly check-ins on objectives and initiatives (prototype ckInfo, ckPass, ckMoveKeys, ckDiagram, ckKanban, ckOverview).
import type { Status } from "./enums";
import { timeUsed, quarterOf } from "./pace";

export type CkItem = { key: string; type: "objective" | "initiative"; id: string; name: string; parent: string; pillarId: string | null; ownerId: string | null; status: Status; progress: number; start: string | null; due: string | null };
export type CkEntry = { key: string; at: string; by: string | null; status: Status; prev: Status | null; confidence: number | null; note: string; next: string };
export type CkSlip = { key: string; at: string; before: string; after: string };
export type Flag = "off" | "risk" | "pace" | "over" | "stale";

const DAY = 86_400_000;
const days = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);
/** Monday of the week a date falls in. */
export const weekStart = (today: string) => { const d = new Date(`${today}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
/** The Friday check-ins are due (prototype "due Friday 4 December"). */
export const dueFriday = (today: string) => { const d = new Date(`${weekStart(today)}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 4); return d.toISOString().slice(0, 10); };

/** What needs attention on one item: status, behind pace (15+ points), overdue, no check-in for 14+ days; and whether it was checked in this week. */
export function ckInfo(it: CkItem, log: CkEntry[], today: string) {
  const expected = it.type === "initiative" && it.start && it.due
    ? (days(it.start, it.due) > 0 ? Math.max(0, Math.min(100, Math.round((days(it.start, today) / days(it.start, it.due)) * 100))) : 0)
    : timeUsed(quarterOf(today).start, quarterOf(today).end, today);
  const gap = it.progress - expected;
  const last = log.filter((c) => c.key === it.key).sort((a, b) => b.at.localeCompare(a.at))[0] ?? null;
  const age = last ? days(last.at, today) : null;
  const done = it.status === "completed";
  const flags: { flag: Flag; n?: number }[] = [];
  if (it.status === "off_track") flags.push({ flag: "off" });
  else if (it.status === "at_risk") flags.push({ flag: "risk" });
  if (!done && gap <= -15) flags.push({ flag: "pace", n: gap });
  if (!done && it.due && it.due < today) flags.push({ flag: "over", n: days(it.due, today) });
  if (!done && (age === null || age >= 14)) flags.push({ flag: "stale", n: age ?? undefined });
  return { expected, gap, last, age, flags, doneWk: !!last && last.at >= weekStart(today), att: flags.length > 0 };
}
export type CkInfo = ReturnType<typeof ckInfo>;

const RANK: Record<Status, number> = { completed: 0, on_track: 1, not_started: 1, at_risk: 2, off_track: 3 };
export type Move = "better" | "worse" | "same";
/** Better or worse, from the status before to the status now. */
export const moveOf = (from: Status, to: Status): Move => (RANK[to] > RANK[from] ? "worse" : RANK[to] < RANK[from] ? "better" : "same");

/** Check-ins of the last seven days, one per item: where it came from (its status before the first one) and where it is now. */
export function weekFlow(log: CkEntry[], slips: CkSlip[], today: string) {
  const wk = log.filter((c) => days(c.at, today) <= 7 && days(c.at, today) >= 0).sort((a, b) => a.at.localeCompare(b.at));
  const by = new Map<string, { first: CkEntry; last: CkEntry }>();
  for (const c of wk) { const x = by.get(c.key); by.set(c.key, { first: x?.first ?? c, last: c }); }
  const rows = [...by.entries()].map(([key, x]) => ({ key, from: x.first.prev ?? x.first.status, to: x.last.status, last: x.last, move: moveOf(x.first.prev ?? x.first.status, x.last.status), slip: slips.find((s) => s.key === key && days(s.at, today) <= 7) ?? null }));
  return { checkIns: wk.length, rows, moves: rows.filter((r) => r.move !== "same").length, slipped: slips.filter((s) => days(s.at, today) <= 7 && days(s.at, today) >= 0) };
}
export type WeekFlow = ReturnType<typeof weekFlow>;

/** The initiative status a check-in status means (inverse of initiativeTone). */
export const iniStatusFor = (s: Status) => ({ on_track: "in_progress", at_risk: "under_review", off_track: "delayed", completed: "completed", not_started: "not_started" } as const)[s];
