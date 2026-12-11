import { describe, expect, it } from "vitest";
import { krHints, objectiveHints, grade, objectiveChecks } from "./quality";

describe("quality checker", () => {
  it("flags a key result that reads like a task (AC11)", () => {
    expect(krHints({ title: "Launch the partner portal", startValue: 0, target: 1 })).toEqual(["task"]);
    expect(krHints({ title: "Set up weekly demos", startValue: 0, target: 10 })).toEqual(["task"]);
    expect(krHints({ title: "Launches per quarter", startValue: 0, target: 4 })).toEqual([]);
  });
  it("flags missing or unchanged targets", () => {
    expect(krHints({ title: "Partners signed", startValue: 3, target: 3 })).toEqual(["sameTarget"]);
    expect(krHints({ title: "Partners signed", startValue: 0, target: "" })).toEqual(["noTarget"]);
  });
  it("checks objectives and grades them", () => {
    expect(objectiveHints({ title: "Grow", supports: null, krs: 0, siblings: 2 })).toEqual(["short", "noSupports", "noKrs"]);
    expect(objectiveHints({ title: "Grow in DACH this year", top: true, krs: 6, siblings: 4 })).toEqual(["tooManyKrs", "tooManyObjectives"]);
    expect(objectiveHints({ title: "Win our first German partners", supports: "kr", krs: 3, siblings: 1 })).toEqual([]);
    expect([grade(0), grade(1), grade(3), grade(5)]).toEqual(["A", "B", "C", "D"]);
  });
});

describe("more quality hints (F3, F8)", () => {
  it("flags a target already met at the start", () => {
    expect(krHints({ title: "Net revenue retention", startValue: 120, target: 110 })).toEqual(["alreadyMet"]);
    expect(krHints({ title: "Median response time", startValue: 20, target: 30, direction: "decrease" })).toEqual(["alreadyMet"]);
    expect(krHints({ title: "Median response time", startValue: 40, target: 30, direction: "decrease" })).toEqual([]);
  });
  it("asks for 2–5 key results, at most one milestone, and not only milestones", () => {
    expect(objectiveHints({ title: "Win our first German partners", supports: "k", krs: 1, milestones: 0 })).toEqual(["fewKrs"]);
    expect(objectiveHints({ title: "Win our first German partners", supports: "k", krs: 3, milestones: 2 })).toEqual(["manyMilestones"]);
    expect(objectiveHints({ title: "Win our first German partners", supports: "k", krs: 2, milestones: 2 })).toEqual(["allMilestones"]);
  });
});

describe("objectiveChecks (slice 58b)", () => {
  it("passes all checks for a clear, linked objective with 3 key results", () => {
    expect(objectiveChecks({ title: "Grow in DACH markets", supports: "kr1", krs: 3 })).toEqual({ passed: ["clear", "supports", "krs"], hints: [], grade: "A" });
  });
  it("a new objective with no key results yet and no link gets two hints", () => {
    const r = objectiveChecks({ title: "Grow in DACH markets", krs: 0 });
    expect(r.passed).toEqual(["clear"]);
    expect(r.hints).toEqual(["noSupports", "noKrs"]);
    expect(r.grade).toBe("C");
  });
  it("a company objective needs no link", () => {
    expect(objectiveChecks({ title: "Win mid-market", top: true, krs: 2 }).passed).toContain("supports");
  });
});
