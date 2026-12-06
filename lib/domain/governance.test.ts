import { describe, it, expect } from "vitest";
import { riskScore, riskBand, riskTrend, sortRisks, packReads, preReadDue } from "./governance";

describe("governance", () => {
  it("scores and bands risks", () => {
    expect(riskScore({ likelihood: 4, impact: 4 })).toBe(16);
    expect([riskBand(16), riskBand(9), riskBand(8)]).toEqual(["high", "medium", "low"]);
  });
  it("trend against the previous score", () => {
    expect(riskTrend({ likelihood: 4, impact: 4, prevLikelihood: 3, prevImpact: 4 })).toBe("rising");
    expect(riskTrend({ likelihood: 2, impact: 3, prevLikelihood: 3, prevImpact: 3 })).toBe("falling");
    expect(riskTrend({ likelihood: 2, impact: 3 })).toBe("stable");
  });
  it("sorts by score", () => {
    expect(sortRisks([{ likelihood: 1, impact: 2 }, { likelihood: 5, impact: 5 }, { likelihood: 3, impact: 3 }]).map(riskScore)).toEqual([25, 9, 2]);
  });
  it("tracks reads per director, not the author", () => {
    expect(packReads(["BR", "ID", "TL"], "TL", { BR: "2026-10-20" })).toEqual([{ id: "BR", readAt: "2026-10-20" }, { id: "ID", readAt: null }]);
    expect(preReadDue("2026-12-10")).toBe("2026-12-08");
  });
});
