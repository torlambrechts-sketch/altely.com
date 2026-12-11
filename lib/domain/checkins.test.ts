import { describe, expect, it } from "vitest";
import { backdateError, submitSummary, teamWalk } from "./checkins";

describe("check-ins (F6)", () => {
  const today = new Date("2026-12-10T15:00:00Z");
  it("allows back-dating up to 14 days, not the future (AC6)", () => {
    expect(backdateError("2026-11-30", today)).toBeNull();
    expect(backdateError("2026-12-10", today)).toBeNull();
    expect(backdateError("2026-11-25", today)).toBe("checkin.err.tooOld");
    expect(backdateError("2026-12-11", today)).toBe("checkin.err.future");
    expect(backdateError("10/12/2026", today)).toBe("checkin.err.date");
  });
  it("counts updated and unchanged rows for Submit all (AC5)", () => {
    expect(submitSummary([{ value: 5, last: 4 }, { value: 4, last: 4 }, { value: 1, last: null }])).toEqual({ updated: 2, same: 1 });
  });
});

describe("teamWalk (F6 team check-in mode)", () => {
  it("puts key results not checked in this week first", () => {
    expect(teamWalk([{ id: "a", checkedInThisWeek: true }, { id: "b", checkedInThisWeek: false }, { id: "c", checkedInThisWeek: true }]).map((k) => k.id)).toEqual(["b", "a", "c"]);
  });
});
