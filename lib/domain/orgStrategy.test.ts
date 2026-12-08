import { describe, expect, it } from "vitest";
import { alignment, pillarOf, unitStrategyState } from "./orgStrategy";

describe("organization strategy", () => {
  const all = [
    { id: "c1", pillarId: "p1", supportsId: null, runTheBusiness: false }, { id: "c2", pillarId: "p2", supportsId: null, runTheBusiness: false },
    { id: "u1", pillarId: null, supportsId: "c1", runTheBusiness: false }, { id: "t1", pillarId: null, supportsId: "u1", runTheBusiness: false },
    { id: "r1", pillarId: null, supportsId: null, runTheBusiness: true },
  ];
  it("maps foundation status to a unit state", () => {
    expect([unitStrategyState("approved"), unitStrategyState("sent"), unitStrategyState("draft"), unitStrategyState(null)]).toEqual(["published", "in_review", "draft", "not_started"]);
  });
  it("finds the pillar up the support chain and the alignment of a unit", () => {
    expect(pillarOf(all[3]!, all)).toBe("p1");
    const a = alignment([all[3]!, all[4]!], [{ id: "c1", pillarId: "p1" }, { id: "c2", pillarId: "p2" }], all);
    expect(a).toEqual({ supported: ["c1"], missing: ["c2"], pillars: ["p1"] });
  });
});
