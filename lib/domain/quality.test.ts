import { describe, expect, it } from "vitest";
import { krHints, objectiveHints, grade } from "./quality";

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
