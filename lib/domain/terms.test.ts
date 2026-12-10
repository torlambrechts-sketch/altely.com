import { describe, it, expect } from "vitest";
import { applyTerms } from "./terms";

describe("terminology (F19)", () => {
  const t = { a: "New objective", b: "Objectives and key results", c: "Add key result", d: "3 key results", e: "Objective added: {title}" };
  it("keeps the default words", () => expect(applyTerms(t, {})).toBe(t));
  it("swaps objective and key result in every form", () => {
    const g = applyTerms(t, { objective: "Goal", keyResult: "Measure" });
    expect(g).toEqual({ a: "New goal", b: "Goals and measures", c: "Add measure", d: "3 measures", e: "Goal added: {title}" });
  });
});
