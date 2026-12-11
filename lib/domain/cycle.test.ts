import { describe, it, expect } from "vitest";
import { checkInDayOf, missedDayOf, missedWeekOf, cycleError, addedLate, cycleEvents, toIcs, localClock, timeZoneOf, personTimeZone, nextStartError } from "./cycle";

const P = { id: "q2", label: "Q2 FY27", startOn: "2026-09-28", weeks: 13, state: "current" as const };
const W = { planning: "Planning week", checkIn: "Check-in", review: "Mid-cycle review", close: "Close" };

describe("cycle settings", () => {
  it("defaults to Friday and reminds the next working day", () => {
    expect(checkInDayOf({})).toBe(5);
    expect(checkInDayOf({ checkInDay: 3 })).toBe(3);
    expect(checkInDayOf({ checkInDay: 6 })).toBe(5);
    expect(missedDayOf(5)).toBe(1);
    expect(missedDayOf(2)).toBe(3);
    // A Friday check-in is missed last week (read on Monday); a Tuesday one this week (read on Wednesday).
    expect(missedWeekOf("2026-12-14", 5)).toBe("2026-12-07");
    expect(missedWeekOf("2026-12-14", 2)).toBe("2026-12-14");
  });
  it("checks the day and a 4–26 week length", () => {
    expect(cycleError({ checkInDay: 5, weeks: 13 })).toBeNull();
    expect(cycleError({ checkInDay: 0, weeks: 13 })).toBe("cycle.err.day");
    expect(cycleError({ checkInDay: 5, weeks: 3 })).toBe("cycle.err.weeks");
    expect(cycleError({ checkInDay: 5, weeks: 27 })).toBe("cycle.err.weeks");
    expect(cycleError({ checkInDay: 5, weeks: null })).toBeNull();
  });
  it("flags objectives added 2+ weeks into an active period", () => {
    expect(addedLate(new Date("2026-10-11T12:00:00Z"), P)).toBe(false);
    expect(addedLate(new Date("2026-10-12T00:00:00Z"), P)).toBe(true);
    expect(addedLate(new Date("2026-12-01T00:00:00Z"), { ...P, state: "next" })).toBe(false);
  });
  it("builds the calendar: planning week, weekly check-in, review and close", () => {
    const ev = cycleEvents([P, { ...P, id: "q1", state: "closed" }], 5, W);
    expect(ev.map((e) => [e.title, e.start, e.end])).toEqual([
      ["Planning week: Q2 FY27", "2026-09-07", "2026-09-12"],
      ["Check-in: Q2 FY27", "2026-10-02", "2026-10-03"],
      ["Mid-cycle review: Q2 FY27", "2026-11-13", "2026-11-14"],
      ["Close: Q2 FY27", "2026-12-25", "2026-12-26"],
    ]);
    const ics = toIcs("Northwind, OKRs", ev, "20261210T000000Z");
    expect(ics).toContain("RRULE:FREQ=WEEKLY;COUNT=13");
    expect(ics).toContain("X-WR-CALNAME:Northwind\\, OKRs");
    expect(ics.split("\r\n").filter((l) => l === "BEGIN:VEVENT")).toHaveLength(4);
  });
});

describe("localClock (AC18: reminders at 09:00 local)", () => {
  it("reads weekday and hour in the org's time zone", () => {
    const mon7utc = new Date("2026-12-07T07:00:00Z");
    expect(localClock(mon7utc, "Europe/Helsinki")).toEqual({ day: 1, hour: 9 });
    expect(localClock(mon7utc, "Europe/Berlin")).toEqual({ day: 1, hour: 8 });
    expect(localClock(new Date("2026-12-07T09:00:00Z"), "Europe/London")).toEqual({ day: 1, hour: 9 });
    expect(timeZoneOf({ timeZone: "Mars/Base" })).toBe("Europe/Berlin");
  });
});

import { TIME_ZONES as ZONES, REMINDER_UTC_HOURS, localClock as clock } from "./cycle";
describe("reminder hours (AC18)", () => {
  it("one of the job's UTC hours is the 09:00 hour locally in every zone, in winter and in summer", () => {
    for (const tz of ZONES) for (const day of ["2026-01-12", "2026-07-13"]) {
      const hit = REMINDER_UTC_HOURS.some((h) => clock(new Date(`${day}T${String(h).padStart(2, "0")}:00:00Z`), tz).hour === 9);
      expect(hit, `${tz} ${day}`).toBe(true);
    }
  });
});

describe("personTimeZone", () => {
  it("uses the person's own zone when it is a known one, else the organisation's", () => {
    expect(personTimeZone("Europe/London", "Europe/Berlin")).toBe("Europe/London");
    expect(personTimeZone("Mars/Base", "Europe/Berlin")).toBe("Europe/Berlin");
    expect(personTimeZone(undefined, "Europe/Oslo")).toBe("Europe/Oslo");
  });
});

describe("next period start (F1)", () => {
  const cur = { startOn: "2026-10-05", weeks: 13 };
  it("must be a Monday after the current period", () => {
    expect(nextStartError("2027-01-04", cur)).toBeNull();
    expect(nextStartError("2027-01-05", cur)).toBe("cycle.err.monday");
    expect(nextStartError("2026-12-28", cur)).toBe("cycle.err.overlap");
    expect(nextStartError("nope", cur)).toBe("cycle.err.start");
    expect(nextStartError("2029-01-01", cur)).toBe("cycle.err.start");
  });
});

