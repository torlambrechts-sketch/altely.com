import { describe, it, expect } from "vitest";
import { quarterOf, timeUsed, pace } from "./pace";

describe("pace", () => {
  it("finds the quarter", () => {
    expect(quarterOf("2026-12-06")).toEqual({ start: "2026-10-01", end: "2026-12-31" });
    expect(quarterOf("2027-02-10")).toEqual({ start: "2027-01-01", end: "2027-03-31" });
  });
  it("time used in the period", () => {
    expect(timeUsed("2026-10-01", "2026-12-31", "2026-10-01")).toBe(1);
    expect(timeUsed("2026-10-01", "2026-12-31", "2026-12-31")).toBe(100);
    expect(timeUsed("2026-10-01", "2026-12-31", "2027-01-05")).toBe(100);
  });
  it("progress against pace", () => {
    expect(pace(33, "2026-12-06")).toEqual({ progress: 33, used: 73, delta: -40 });
  });
});
