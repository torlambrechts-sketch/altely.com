import { describe, it, expect } from "vitest";
import { canCarry, carriedKrs } from "./carryOver";

describe("carry-over", () => {
  it("is offered only for an editable current objective with a next period, once", () => {
    const ok = { periodState: "current" as const, hasNext: true, carried: false, canEdit: true };
    expect(canCarry(ok)).toBe(true);
    expect(canCarry({ ...ok, periodState: "closed" })).toBe(false);
    expect(canCarry({ ...ok, hasNext: false })).toBe(false);
    expect(canCarry({ ...ok, carried: true })).toBe(false);
    expect(canCarry({ ...ok, canEdit: false })).toBe(false);
  });
  it("takes the unfinished key results, starting at their latest value", () => {
    const k = { ownerId: "a", contributorIds: ["b"], format: "count", sort: 0 };
    const out = carriedKrs([
      { ...k, id: "1", title: "Partners", target: 3, value: 1, progress: 33 },
      { ...k, id: "2", title: "Done one", target: 5, value: 5, progress: 100 },
    ]);
    expect(out).toEqual([{ title: "Partners", ownerId: "a", contributorIds: ["b"], format: "count", startValue: 1, target: 3, direction: "increase", weight: 1, sort: 0 }]);
  });
});
