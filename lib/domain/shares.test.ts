import { describe, expect, it } from "vitest";
import { rollUp, spread, spreadHistory, canCheckInShare, sharesError } from "./shares";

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

describe("spreadHistory (AC22)", () => {
  it("carries each share's latest confidence forward and gives low and high per week", () => {
    expect(spreadHistory([
      { shareId: "a", week: "2026-11-02", confidence: 7 },
      { shareId: "b", week: "2026-11-09", confidence: 4 },
      { shareId: "a", week: "2026-11-16", confidence: 8 },
    ])).toEqual([
      { week: "2026-11-02", low: 7, high: 7 },
      { week: "2026-11-09", low: 4, high: 7 },
      { week: "2026-11-16", low: 4, high: 8 },
    ]);
  });
  it("is empty without check-ins", () => expect(spreadHistory([])).toEqual([]));
});
