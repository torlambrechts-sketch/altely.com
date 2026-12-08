// Work › My work (prototype vMyWork, spDay, spStats): groups, sprint day and points. Pure functions.
import { TASK_STATUSES, type TaskStatus } from "./enums";

const DAY = 864e5;
const ms = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const iso = (n: number) => new Date(n).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => iso(ms(d) + n * DAY);

export type MyTask = { id: string; status: TaskStatus; due: string | null; focusOn: string | null; doneOn: string | null };
export const MY_GROUPS = ["focus", "overdue", "week", "later", "none", "done"] as const;
export type MyGroup = (typeof MY_GROUPS)[number];

/**
 * My work groups: Today's focus (starred today), Overdue, Due this week (next 7 days), Later, No due date,
 * and Done in the last 7 days. An open task sits in one group only; focus wins.
 */
export function myGroups<T extends MyTask>(tasks: T[], today: string): Record<MyGroup, T[]> {
  const wk = addDays(today, 6), ago = addDays(today, -7);
  const open = tasks.filter((t) => t.status !== "done");
  const rest = open.filter((t) => t.focusOn !== today);
  const byDue = (a: T, b: T) => (a.due ?? "9999").localeCompare(b.due ?? "9999");
  return {
    focus: open.filter((t) => t.focusOn === today).sort(byDue),
    overdue: rest.filter((t) => t.due && t.due < today).sort(byDue),
    week: rest.filter((t) => t.due && t.due >= today && t.due <= wk).sort(byDue),
    later: rest.filter((t) => t.due && t.due > wk).sort(byDue),
    none: rest.filter((t) => !t.due),
    done: tasks.filter((t) => t.status === "done" && (!t.doneOn || t.doneOn >= ago)),
  };
}

/** Counts per task status (My work by status). */
export const statusCounts = (tasks: { status: TaskStatus }[]) => TASK_STATUSES.map((s) => ({ status: s, n: tasks.filter((t) => t.status === s).length }));

/** Working days of a sprint and which one today is (prototype spDay): weekdays from start to end; today is clamped into the sprint. */
export function sprintDay(start: string | null, end: string | null, today: string) {
  if (!start || !end) return { i: 0, n: 0 };
  const days: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) { const w = new Date(ms(d)).getUTCDay(); if (w !== 0 && w !== 6) days.push(d); }
  const i = days.filter((d) => d <= today).length;
  return { i: Math.max(1, Math.min(days.length, i)), n: days.length };
}

/** Sprint points (prototype spStats): estimates of its tasks, done and total, and the share done. */
export function sprintPoints(tasks: { status: TaskStatus; estimate: number | null }[]) {
  const total = tasks.reduce((a, t) => a + (t.estimate ?? 0), 0);
  const done = tasks.filter((t) => t.status === "done").reduce((a, t) => a + (t.estimate ?? 0), 0);
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}

/** "morning" before noon, else "afternoon" (prototype greeting). */
export const dayPart = (hour: number) => (hour < 12 ? "morning" : "afternoon");

/** A workspace's two-letter code for its badge: the first letters of its first two words ("Hamburg office setup" → "HO"). */
export const wsCode = (name: string) => name.split(/[\s·]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

/** Health of an active sprint (prototype spHealth): points done against a straight line from 0 on day 1 to all on the last day. */
export function sprintHealth(points: { done: number; total: number }, day: { i: number; n: number }): "on_track" | "at_risk" | "off_track" {
  const expected = (points.total * (day.i - 1)) / Math.max(1, day.n - 1);
  const gap = points.done - expected;
  return gap >= -2 ? "on_track" : gap >= -points.total * 0.2 ? "at_risk" : "off_track";
}
