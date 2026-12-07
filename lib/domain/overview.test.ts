import { describe, it, expect } from "vitest";
import { mondayOf, lastWeeks, checkInsPerWeek, weekOfQuarter, deliveredVsPace } from "./overview";

describe("plan overview", () => {
  it("weeks", () => {
    expect(mondayOf("2026-12-06")).toBe("2026-11-30");
    expect(lastWeeks("2026-12-06", 2)).toEqual([{ index: 1, start: "2026-11-23", end: "2026-11-29" }, { index: 2, start: "2026-11-30", end: "2026-12-06" }]);
    expect(weekOfQuarter("2026-12-06")).toBe(10);
    expect(weekOfQuarter("2026-10-01")).toBe(1);
  });
  it("check-ins per week by status", () => {
    const r = checkInsPerWeek([{ at: "2026-11-27", status: "at_risk" }, { at: "2026-12-01", status: "on_track" }, { at: "2026-12-02", status: "completed" }, { at: "2026-12-03", status: "off_track" }], "2026-12-06", 2);
    expect(r.map((w) => [w.on, w.risk, w.off])).toEqual([[0, 1, 0], [2, 0, 1]]);
  });
  it("delivered line carries values forward; expected pace runs to week/13", () => {
    const r = deliveredVsPace([{ week: "2026-11-16", progress: 36 }, { week: "2026-11-23", progress: 39 }], 42, "2026-12-06", 4);
    expect(r.actual).toEqual([null, 36, 39, 42]);
    expect(r.expected).toEqual([36, 50, 63, 77]);
    expect(r.behind).toBe(35);
  });
});
