import { describe, it, expect } from "vitest";
import { scopeChange, scopeCounts, onPaceShare, onPaceTone, planningCounts, closeReadiness, canSeeCloseReadiness, carryChain, carriedTimes, cycleStage } from "./cycleOverview";

describe("scope change since start (AC53)", () => {
  const start = [{ objectiveId: "o1", title: "Grow", krs: [{ id: "k1", title: "Revenue", target: 10 }, { id: "k2", title: "Logos", target: 5 }] }];
  it("finds added, dropped and re-targeted key results", () => {
    const now = [{ objectiveId: "o1", title: "Grow", krs: [{ id: "k1", title: "Revenue", target: 12 }, { id: "k3", title: "NPS", target: 40 }] }];
    const lines = scopeChange(start, now);
    expect(lines).toEqual([
      { kind: "retargeted", krId: "k1", title: "Revenue", objective: "Grow", before: 10, after: 12 },
      { kind: "added", krId: "k3", title: "NPS", objective: "Grow", before: null, after: 40 },
      { kind: "dropped", krId: "k2", title: "Logos", objective: "Grow", before: 5, after: null },
    ]);
    expect(scopeCounts(lines)).toEqual({ added: 1, dropped: 1, retargeted: 1 });
  });
  it("is empty when nothing changed", () => expect(scopeChange(start, start)).toEqual([]));
});

describe("summary figures (AC53)", () => {
  it("share on pace", () => {
    expect(onPaceShare(["on_track", "at_risk", "on_track", null])).toBe(50);
    expect(onPaceShare([])).toBeNull();
    expect([onPaceTone(70), onPaceTone(40), onPaceTone(39), onPaceTone(null)]).toEqual(["ok", "risk", "off", undefined]);
  });
  it("stage", () => {
    expect(cycleStage(["closed", "current", "next"])).toBe("active");
    expect(cycleStage(["closed", "closing", "next"])).toBe("closing");
    expect(cycleStage(["closed", "next"])).toBe("planning");
    expect(cycleStage(["closed"])).toBe("closed");
  });
});

describe("planning counts (AC54)", () => {
  it("lists every team, including teams with no drafts", () => {
    expect(planningCounts([{ id: "a", name: "Sales" }, { id: "b", name: "Finance" }], [{ unitId: "a", approval: "draft" }, { unitId: "a", approval: "approved" }, { unitId: "a", approval: "in_review" }]))
      .toEqual([{ id: "a", name: "Sales", draft: 1, inReview: 1, approved: 1 }, { id: "b", name: "Finance", draft: 0, inReview: 0, approved: 0 }]);
  });
});

describe("close readiness (AC55)", () => {
  const units = [{ id: "a", name: "Sales" }, { id: "b", name: "Finance" }, { id: "c", name: "Empty" }];
  it("counts graded, decided and the retro per team; ready when all three are done", () => {
    const r = closeReadiness(units, [{ unitId: "a", graded: true, decision: "done" }, { unitId: "b", graded: true, decision: null }], new Set(["a"]));
    expect(r).toEqual([
      { id: "a", name: "Sales", objectives: 1, graded: 1, decided: 1, retro: true, ready: true },
      { id: "b", name: "Finance", objectives: 1, graded: 1, decided: 0, retro: false, ready: false },
    ]);
  });
  it("admins and leads of top-level units see it; other leads do not", () => {
    const tree = [{ id: "root", parentId: null }, { id: "dept", parentId: "root" }, { id: "team", parentId: "dept" }];
    expect(canSeeCloseReadiness({ isAdmin: true, leadOf: [] }, tree)).toBe(true);
    expect(canSeeCloseReadiness({ isAdmin: false, leadOf: ["dept"] }, tree)).toBe(true);
    expect(canSeeCloseReadiness({ isAdmin: false, leadOf: ["team"] }, tree)).toBe(false);
  });
});

describe("carry-over chain (AC56)", () => {
  const objs = new Map([
    ["o1", { carriedFromId: null, periodLabel: "Q4 FY26" }],
    ["o2", { carriedFromId: "o1", periodLabel: "Q1 FY27" }],
    ["o3", { carriedFromId: "o2", periodLabel: "Q2 FY27" }],
  ]);
  it("lists the periods oldest first and counts the carries", () => {
    expect(carryChain("o3", objs)).toEqual(["Q4 FY26", "Q1 FY27", "Q2 FY27"]);
    expect(carriedTimes(carryChain("o3", objs))).toBe(2);
    expect(carriedTimes(carryChain("o1", objs))).toBe(0);
  });
  it("stops on a loop", () => {
    const loop = new Map([["x", { carriedFromId: "y", periodLabel: "A" }], ["y", { carriedFromId: "x", periodLabel: "B" }]]);
    expect(carryChain("x", loop)).toEqual(["B", "A"]);
  });
});
