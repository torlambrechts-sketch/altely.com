// History (F14): one timeline per objective and key result, and the state of key results on a past date (Compare).
import type { CheckinStatus } from "./enums";
import { progress, type CheckIn, type Kr } from "./okr";

export const TIMELINE_TYPES = ["checkin", "change", "comment"] as const;
export type TimelineType = (typeof TIMELINE_TYPES)[number];

/** Newest first, optionally only one type ("" or "all" = everything). */
export function timeline<T extends { type: TimelineType; at: number }>(items: T[], type?: string | null): T[] {
  const only = type && type !== "all" ? type : null;
  return items.filter((x) => !only || x.type === only).sort((a, b) => b.at - a.at);
}

export const isIsoDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
/** The last millisecond of a day (UTC): "as of" a date includes that whole day. */
export const endOfDay = (iso: string) => Date.parse(`${iso}T00:00:00Z`) + 86_400_000 - 1;

/** The two dates to compare, from a link: valid ISO dates, oldest first; defaults to the period start and today. */
export function compareRange(from: unknown, to: unknown, dflt: { from: string; to: string }): { from: string; to: string } {
  const a = isIsoDate(from) ? from : dflt.from;
  const b = isIsoDate(to) ? to : dflt.to;
  return a <= b ? { from: a, to: b } : { from: b, to: a };
}

export type KrStateAt = { value: number; status: CheckinStatus | null; progress: number };
/** A key result as of a moment: its latest check-in made by then (else its start value, no status). */
export function stateAt(kr: Kr, checkIns: CheckIn[], at: number): KrStateAt {
  const last = checkIns.filter((c) => c.keyResultId === kr.id && c.createdAt.getTime() <= at).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
  const value = last?.value ?? kr.startValue;
  return { value, status: last?.status ?? null, progress: progress(kr, value) };
}

/** A key result on two dates: both states, the change in progress points and whether its status changed. */
export function compareKr(kr: Kr, checkIns: CheckIn[], from: string, to: string) {
  const a = stateAt(kr, checkIns, endOfDay(from));
  const b = stateAt(kr, checkIns, endOfDay(to));
  return { from: a, to: b, delta: b.progress - a.progress, statusChanged: a.status !== b.status, checkIns: checkIns.filter((c) => c.keyResultId === kr.id && c.createdAt.getTime() > endOfDay(from) && c.createdAt.getTime() <= endOfDay(to)).length };
}
