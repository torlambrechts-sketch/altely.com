import { describe, it, expect } from "vitest";
import { weeklyDigest } from "./digest";

const d = {
  krs: [
    { id: "k1", name: "A", ownerId: "me", status: "at_risk" as const, progress: 40, due: true },
    { id: "k2", name: "B", ownerId: "me", status: "off_track" as const, progress: 60, due: false },
    { id: "k3", name: "C", ownerId: "you", status: "off_track" as const, progress: 10, due: true },
  ],
  initiatives: [{ id: "i1", name: "Late", ownerId: "me", status: "delayed" }],
  kpis: [{ id: "m1", name: "MRR", ownerId: "me", status: "off_track" as const, value: 5, target: 6, unitLabel: "€m" }, { id: "m2", name: "NPS", ownerId: "me", status: "on_track" as const, value: 50, target: 45, unitLabel: "" }],
};

describe("weekly digest", () => {
  it("lists my priorities (worst first), check-ins due and scorecard misses", () => {
    const r = weeklyDigest("me", "mine", d);
    expect(r.priorities.map((p) => p.id)).toEqual(["k2", "k1", "i1"]);
    expect(r.checkIns.map((c) => c.id)).toEqual(["k1"]);
    expect(r.misses.map((m) => m.id)).toEqual(["m1"]);
  });
  it("leaders see the whole organisation", () => {
    expect(weeklyDigest("me", "all", d).priorities[0]!.id).toBe("k3");
  });
});
