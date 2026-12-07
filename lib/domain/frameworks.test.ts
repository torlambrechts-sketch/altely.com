import { describe, it, expect } from "vitest";
import packsJson from "../../db/seed/frameworks.json";
import { BASE_KEY, differences, hoursPerMonth, isRenamed, itemsToReview, landings, renamedCount, rhythmMarks, visibleLevels, type FwPack, type LevelCounts } from "./frameworks";
import { arcTextPath, fitArc, sectorPath, slice } from "./radial";

const packs = packsJson as unknown as FwPack[];
const P = (k: string) => packs.find((p) => p.key === k)!;
const base = P(BASE_KEY);
const counts: LevelCounts = { ambition: 1, pillar: 4, obj: 15, kr: 21, ini: 10, task: 50, kpi: 12 };

describe("framework packs", () => {
  it("has the six frameworks in order", () => {
    expect(packs.map((p) => p.key)).toEqual(["betelos", "okr", "bsc", "ogsm", "os", "opp"]);
  });
  it("counts levels, names changed and meeting time", () => {
    expect(visibleLevels(P("okr")).length).toBe(5);
    expect(renamedCount(P("betelos"), base)).toBe(0);
    expect(renamedCount(P("os"), base)).toBe(7);
    expect(Math.round(hoursPerMonth(P("okr")))).toBe(2);
    expect(Math.round(hoursPerMonth(P("os")))).toBe(9);
    expect(Math.round(hoursPerMonth(P("opp")))).toBe(14);
    expect(isRenamed(P("bsc"), base, "pillar")).toBe(true);
  });
  it("says where every item lands, and nothing is lost", () => {
    const l = landings(P("ogsm"), base, counts);
    expect(l.find((x) => x.level === "obj")).toMatchObject({ kind: "folded", count: 15 });
    expect(landings(P("okr"), base, counts).find((x) => x.level === "pillar")).toMatchObject({ kind: "tags" });
    expect(landings(P("bsc"), base, counts).find((x) => x.level === "pillar")?.kind).toBe("regrouped");
    expect(l.reduce((s, x) => s + x.count, 0)).toBe(113);
    expect(itemsToReview(P("bsc"), counts)).toBe(15);
    expect(itemsToReview(P("opp"), counts)).toBe(0);
  });
  it("puts the scorecard on the wheel with the meetings", () => {
    expect(rhythmMarks(P("opp")).map((m) => m.cadence)).toEqual(["Daily", "Weekly", "Monthly", "Weekly"]);
    expect(rhythmMarks(P("betelos"))).toHaveLength(1);
  });
  it("greys out values that match Betelos", () => {
    const d = differences(packs, base, counts, (k, v) => `${k}${v ? JSON.stringify(v) : ""}`);
    const levels = d.find((r) => r.key === "levels")!;
    expect(levels.values.map((v) => v.same)).toEqual([true, false, true, false, false, true]);
  });
});

describe("radial geometry", () => {
  it("draws sectors and keeps lower labels upright", () => {
    expect(sectorPath(0, 0, 10, 20, 0, Math.PI / 2)).toBe("M20,0 A20,20 0 0 1 0,20 L0,10 A10,10 0 0 0 10,0 Z");
    const top = slice(0, 6), bottom = slice(3, 6);
    expect(arcTextPath(0, 0, 100, top.a0, top.a1).bottom).toBe(false);
    expect(arcTextPath(0, 0, 100, bottom.a0, bottom.a1).bottom).toBe(true);
  });
  it("wraps and shrinks labels to fit", () => {
    const s = slice(0, 6);
    expect(fitArc("Task", 400, s.a0, s.a1, 15).lines).toHaveLength(1);
    const long = fitArc("Monthly management meeting", 80, s.a0, s.a1, 15);
    expect(long.lines).toHaveLength(2);
    expect(long.size).toBeLessThan(15);
  });
});
