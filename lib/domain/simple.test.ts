import { describe, expect, it } from "vitest";
import { netConfidence, statusCounts, unitKrIds } from "./simple";

describe("simple app rules", () => {
  it("net confidence leaves out not started and runs from -100 to 100", () => {
    expect(netConfidence(["on_track", "on_track", "at_risk", "off_track", "not_started"])).toBe(25);
    expect(netConfidence(["off_track"])).toBe(-100);
    expect(netConfidence(["not_started"])).toBeNull();
    expect(statusCounts(["completed", "at_risk"]).on).toBe(1);
  });

  it("unit key results come from the unit's objectives; null is the company plan", () => {
    const krs = [{ id: "k1", objectiveId: "o1" }, { id: "k2", objectiveId: "o2" }];
    const objs = [{ id: "o1", unitId: "u" }, { id: "o2", unitId: null }];
    expect(unitKrIds(krs, objs, "u")).toEqual(["k1"]);
    expect(unitKrIds(krs, objs, null)).toEqual(["k2"]);
  });
});
