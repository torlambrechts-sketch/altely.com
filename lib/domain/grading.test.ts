import { describe, it, expect } from "vitest";
import { calcScore, effectiveScore, scoreTone, objectiveScore, needsReason, canGrade } from "./grading";

describe("grading", () => {
  it("scores progress as 0.0–1.0 with one decimal", () => {
    expect(calcScore(33)).toBe(0.3);
    expect(calcScore(67)).toBe(0.7);
    expect(calcScore(100)).toBe(1);
    expect(effectiveScore({ score: null, progress: 45 })).toBe(0.5);
    expect(effectiveScore({ score: 0.8, progress: 45 })).toBe(0.8);
  });
  it("bands red / amber / green and averages objectives", () => {
    expect([0.3, 0.4, 0.6, 0.7].map(scoreTone)).toEqual(["off", "risk", "risk", "on"]);
    expect(objectiveScore([0.3, 0.7, 1])).toBe(0.7);
    expect(objectiveScore([])).toBeNull();
  });
  it("asks a reason only for an adjusted score, and lets editors grade the current period only", () => {
    expect(needsReason(0.3, 33)).toBe(false);
    expect(needsReason(0.5, 33)).toBe(true);
    const lead = { personId: "p", isAdmin: false, leadOf: ["u1"] };
    expect(canGrade(lead, { unitId: "u1", ownerId: null }, "current")).toBe(true);
    expect(canGrade(lead, { unitId: "u1", ownerId: null }, "closed")).toBe(false);
    // AC13 (v18): an objective left ungraded when the next period started can still be graded in the closed period; a graded one cannot be changed.
    expect(canGrade(lead, { unitId: "u1", ownerId: null, decision: null }, "closed")).toBe(true);
    expect(canGrade(lead, { unitId: "u1", ownerId: null, decision: "done" }, "closed")).toBe(false);
    expect(canGrade(lead, { unitId: "u2", ownerId: null }, "current")).toBe(false);
  });
});

describe("templateUsage (F17)", () => {
  it("counts uses and averages the final score of graded objectives", async () => {
    const { templateUsage } = await import("./grading");
    const u = templateUsage(
      [{ id: "a", templateId: "t1", decision: "done" }, { id: "b", templateId: "t1", decision: null }, { id: "c", templateId: null, decision: "done" }, { id: "d", templateId: "t2", decision: "drop" }],
      [{ objectiveId: "a", score: 0.6 }, { objectiveId: "a", score: 0.8 }, { objectiveId: "b", score: 1 }, { objectiveId: "d", score: null }],
    );
    expect(u).toEqual({ t1: { n: 2, score: 0.7 }, t2: { n: 1, score: null } });
  });
});
