import { describe, expect, it } from "vitest";
import { rollUp, spread, canCheckInShare, sharesError } from "./shares";

describe("shared key results (AC22)", () => {
  it("rolls up the latest share values and shows the confidence spread", () => {
    expect(rollUp([{ value: 2, confidence: 8 }, { value: 1.5, confidence: 4 }, { value: null, confidence: null }])).toBe(3.5);
    expect(spread([{ value: 2, confidence: 8 }, { value: 1, confidence: 4 }])).toEqual({ low: 4, high: 8 });
    expect(spread([{ value: null, confidence: null }])).toBeNull();
  });
  it("lets the share's team, the owner and admins check in", () => {
    const a = { personId: "p", isAdmin: false, leadOf: [] as string[] };
    expect(canCheckInShare(a, { unitId: "u1" }, null, ["u1"])).toBe(true);
    expect(canCheckInShare(a, { unitId: "u1" }, "p", [])).toBe(true);
    expect(canCheckInShare(a, { unitId: "u1" }, null, ["u2"])).toBe(false);
  });
  it("needs distinct teams and positive targets", () => {
    expect(sharesError([{ unitId: "a", target: 1 }, { unitId: "a", target: 2 }])).toBe("share.err.twice");
    expect(sharesError([{ unitId: "a", target: 0 }])).toBe("share.err.target");
    expect(sharesError([{ unitId: "a", target: 1 }, { unitId: "b", target: 2 }])).toBeNull();
  });
});
