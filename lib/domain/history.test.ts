import { describe, expect, it } from "vitest";
import { timeline, compareRange, stateAt, compareKr, endOfDay, isIsoDate } from "./history";
import type { CheckIn, Kr } from "./okr";

const kr: Kr = { id: "k", objectiveId: "o", unitId: "u", title: "Partners", ownerId: null, contributorIds: [], format: "count", startValue: 0, target: 10 };
const ci = (value: number, day: string, status: CheckIn["status"] = "on_track"): CheckIn =>
  ({ id: day, keyResultId: "k", authorId: null, week: day, value, status, note: "", createdAt: new Date(`${day}T10:00:00Z`) });
const cis = [ci(2, "2026-10-05", "at_risk"), ci(5, "2026-10-19"), ci(8, "2026-11-02")];

describe("history", () => {
  it("sorts the timeline newest first and filters by type", () => {
    const items = [{ type: "checkin" as const, at: 1 }, { type: "change" as const, at: 3 }, { type: "comment" as const, at: 2 }];
    expect(timeline(items).map((x) => x.at)).toEqual([3, 2, 1]);
    expect(timeline(items, "change")).toEqual([{ type: "change", at: 3 }]);
    expect(timeline(items, "all")).toHaveLength(3);
  });

  it("reads and orders the compare dates from a link", () => {
    const d = { from: "2026-10-01", to: "2026-12-10" };
    expect(compareRange(undefined, "nope", d)).toEqual(d);
    expect(compareRange("2026-11-30", "2026-10-15", d)).toEqual({ from: "2026-10-15", to: "2026-11-30" });
    expect(isIsoDate("2026-13-40")).toBe(false);
  });

  it("knows a key result's value and status on a past date", () => {
    expect(stateAt(kr, cis, endOfDay("2026-10-01"))).toEqual({ value: 0, status: null, progress: 0 });
    expect(stateAt(kr, cis, endOfDay("2026-10-05"))).toEqual({ value: 2, status: "at_risk", progress: 20 });
    expect(stateAt(kr, cis, endOfDay("2026-10-31"))).toMatchObject({ value: 5, status: "on_track" });
  });

  it("compares two dates", () => {
    expect(compareKr(kr, cis, "2026-10-05", "2026-11-02")).toEqual({
      from: { value: 2, status: "at_risk", progress: 20 }, to: { value: 8, status: "on_track", progress: 80 }, delta: 60, statusChanged: true, checkIns: 2,
    });
  });
});
