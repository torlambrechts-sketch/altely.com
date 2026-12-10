import { describe, it, expect } from "vitest";
import { onTrackShare, sumCounts } from "./heat";

describe("Heat map share on track", () => {
  it("counts only key results with a status", () => {
    expect(onTrackShare({ on: 1, risk: 1, off: 0, none: 2, total: 4 })).toBe(50);
    expect(onTrackShare({ on: 0, risk: 0, off: 0, none: 3, total: 3 })).toBeNull();
  });
  it("adds objectives up", () => {
    expect(sumCounts([{ on: 1, risk: 0, off: 1, none: 0, total: 2 }, { on: 2, risk: 1, off: 0, none: 1, total: 4 }])).toEqual({ on: 3, risk: 1, off: 1, none: 1, total: 6 });
  });
});
