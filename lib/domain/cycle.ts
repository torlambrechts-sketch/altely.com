import { ALL_TIME_ZONES } from "./timezones";
import { addWeeks } from "./okr";
import { midWeek } from "./retro";
import type { PeriodRow } from "./periods";

/** Cycle settings (F1): the weekday check-ins are due (1 = Monday … 5 = Friday) and period lengths. */
export const CHECKIN_DAYS = [1, 2, 3, 4, 5] as const;
export const DEFAULT_CHECKIN_DAY = 5;
export const MIN_WEEKS = 4, MAX_WEEKS = 26;
/** Objectives added this many weeks or more after their period started are flagged "added late". */
export const LATE_AFTER_WEEKS = 2;
/** Planning opens this many weeks before a period starts. */
export const PLANNING_WEEKS_BEFORE = 3;

export const checkInDayOf = (settings: { checkInDay?: number } | null | undefined) => {
  const d = settings?.checkInDay;
  return d && d >= 1 && d <= 5 ? d : DEFAULT_CHECKIN_DAY;
};
/** Time zones offered for the organisation (Settings › OKRs › Cycle) and each person (Inbox › Settings); reminders go out at REMINDER_HOUR there (AC18, F12). */
export const TIME_ZONES = ALL_TIME_ZONES;
export const isTimeZone = (z: unknown): z is string => typeof z === "string" && TIME_ZONES.includes(z);
export const DEFAULT_TIME_ZONE = "Europe/Berlin";
export const REMINDER_HOUR = 9;
/** The UTC hours the reminders job runs (vercel.json): every hour, so it reaches the 09:00 hour in every zone, summer and winter (AC18). */
export const REMINDER_UTC_HOURS = Array.from({ length: 24 }, (_, h) => h);
export const timeZoneOf = (settings: { timeZone?: string } | null | undefined) =>
  isTimeZone(settings?.timeZone) ? settings!.timeZone! : DEFAULT_TIME_ZONE;
/** A person's own time zone if they set a known one, else the organisation's (F12: quiet hours follow the user's time zone). */
export const personTimeZone = (pref: unknown, orgZone: string) =>
  isTimeZone(pref) ? pref : orgZone;
/** Weekday (0 = Sunday) and hour of `now` in a time zone. */
export function localClock(now: Date, tz: string): { day: number; hour: number } {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "short", hour: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const wd = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  return { day: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(wd), hour: Number(parts.find((p) => p.type === "hour")?.value ?? 0) };
}

/** The weekday "missed" reminders go out: the next working day after the check-in day. */
export const missedDayOf = (checkInDay: number) => (checkInDay >= 5 ? 1 : checkInDay + 1);

/** The week whose check-in was missed, seen on the missed-reminder day: last week for a Friday check-in (read on Monday), else this week. */
export const missedWeekOf = (week: string, checkInDay: number) => (checkInDay >= 5 ? addWeeks(week, -1) : week);

export function cycleError(v: { checkInDay: number; weeks: number | null }): string | null {
  if (!CHECKIN_DAYS.includes(v.checkInDay as (typeof CHECKIN_DAYS)[number])) return "cycle.err.day";
  if (v.weeks !== null && (!Number.isInteger(v.weeks) || v.weeks < MIN_WEEKS || v.weeks > MAX_WEEKS)) return "cycle.err.weeks";
  return null;
}

/** Was the objective added after its (active or closed) period was well under way? Planning periods never flag. */
export function addedLate(createdAt: Date, period: Pick<PeriodRow, "startOn" | "state"> | null | undefined): boolean {
  if (!period || period.state === "next") return false;
  return createdAt.getTime() >= Date.parse(`${addWeeks(period.startOn, LATE_AFTER_WEEKS)}T00:00:00Z`);
}

/** The date of weekday `day` (1–7) in the week starting Monday `week`. */
const dayIn = (week: string, day: number) => new Date(Date.parse(`${week}T00:00:00Z`) + (day - 1) * 86_400_000).toISOString().slice(0, 10);
const compact = (iso: string) => iso.replaceAll("-", "");
const nextDay = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
const esc = (s: string) => s.replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");

export type CycleEvent = { uid: string; title: string; start: string; end: string; weekly?: number };
/** The cycle's calendar (F1 Share): planning week, the weekly check-in, the mid-cycle review and the close, for every period not yet closed. */
export function cycleEvents(periods: PeriodRow[], checkInDay: number, words: { planning: string; checkIn: string; review: string; close: string }): CycleEvent[] {
  const out: CycleEvent[] = [];
  for (const p of periods.filter((x) => x.state !== "closed")) {
    const planStart = addWeeks(p.startOn, -PLANNING_WEEKS_BEFORE);
    out.push({ uid: `${p.id}-planning`, title: `${words.planning}: ${p.label}`, start: planStart, end: dayIn(planStart, 6) });
    const first = dayIn(p.startOn, checkInDay);
    out.push({ uid: `${p.id}-checkin`, title: `${words.checkIn}: ${p.label}`, start: first, end: nextDay(first), weekly: p.weeks });
    const mid = dayIn(midWeek(p.startOn, p.weeks), checkInDay);
    out.push({ uid: `${p.id}-review`, title: `${words.review}: ${p.label}`, start: mid, end: nextDay(mid) });
    const close = dayIn(addWeeks(p.startOn, p.weeks - 1), checkInDay);
    out.push({ uid: `${p.id}-close`, title: `${words.close}: ${p.label}`, start: close, end: nextDay(close) });
  }
  return out;
}

/** An iCalendar (.ics) file of all-day events; `stamp` is the creation time (UTC, YYYYMMDDTHHMMSSZ). */
export function toIcs(name: string, events: CycleEvent[], stamp: string): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Altely//OKR cycle//EN", "CALSCALE:GREGORIAN", `X-WR-CALNAME:${esc(name)}`];
  for (const e of events) {
    lines.push("BEGIN:VEVENT", `UID:${e.uid}@altely`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${compact(e.start)}`, `DTEND;VALUE=DATE:${compact(e.end)}`, `SUMMARY:${esc(e.title)}`);
    if (e.weekly) lines.push(`RRULE:FREQ=WEEKLY;COUNT=${e.weekly}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}

/**
 * The admin sets the next period's start date (F1). It must be a Monday after the current period ends, at most a year out.
 * Returns a strings key or null.
 */
export function nextStartError(startOn: string, current: { startOn: string; weeks: number } | null): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startOn) || Number.isNaN(Date.parse(`${startOn}T00:00:00Z`))) return "cycle.err.start";
  if (new Date(`${startOn}T00:00:00Z`).getUTCDay() !== 1) return "cycle.err.monday";
  if (current) {
    const end = Date.parse(`${current.startOn}T00:00:00Z`) + current.weeks * 7 * 86_400_000;
    const at = Date.parse(`${startOn}T00:00:00Z`);
    if (at < end) return "cycle.err.overlap";
    if (at > end + 52 * 7 * 86_400_000) return "cycle.err.start";
  }
  return null;
}
