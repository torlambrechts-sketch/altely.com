import { describe, it, expect } from "vitest";
import { periodWeek, idealAt, trend } from "./strategy";
import type { Kr, CheckIn } from "./okr";

const p = { start: "2026-10-05", weeks: 13 };
const kr: Kr = { id: "k", objectiveId: "o", unitId: "u", title: "k", ownerId: null, contributorIds: [], format: "count", startValue: 0, target: 13 };
const ci = (week: string, value: number, hour = 9): CheckIn => ({ id: `${week}${hour}`, keyResultId: "k", authorId: null, week, value, status: "on_track", note: "", createdAt: new Date(`${week}T${String(hour).padStart(2, "0")}:00:00Z`) });

describe("strategy period", () => {
  it("numbers the weeks of the period and clamps", () => {
    expect(periodWeek(p, "2026-10-05")).toBe(1);
    expect(periodWeek(p, "2026-12-07")).toBe(10);
    expect(periodWeek(p, "2026-09-01")).toBe(1);
    expect(periodWeek(p, "2027-06-07")).toBe(13);
  });
  it("ideal path runs from start to target, also downwards", () => {
    expect(idealAt(kr, p, 0)).toBe(0);
    expect(idealAt(kr, p, 10)).toBe(10);
    expect(idealAt(kr, p, 20)).toBe(13);
    expect(idealAt({ startValue: 60, target: 34 }, p, 13 / 2)).toBe(47);
  });
  it("trend takes the latest check-in per week and none in the future", () => {
    const t = trend(kr, [ci("2026-10-05", 1), ci("2026-10-05", 2, 15), ci("2026-10-19", 3), ci("2026-12-14", 9)], p, "2026-12-07");
    expect(t).toHaveLength(13);
    expect(t.slice(0, 3).map((x) => x.actual)).toEqual([2, null, 3]);
    expect(t[10]!.actual).toBeNull();
    expect(t[12]!.ideal).toBe(13);
  });
});

describe("Company OKRs", () => {
  it("counts supporting objectives and groups by pillar", async () => {
    const { supportCount, byPillar } = await import("./strategy");
    expect(supportCount(["k1", "k2"], [{ supportsKrId: "k1" }, { supportsKrId: "k2" }, { supportsKrId: "k9" }, { supportsKrId: null }])).toBe(2);
    const g = byPillar(["p1", "p2"], [{ id: "a", pillarId: "p2" }, { id: "b", pillarId: null }, { id: "c", pillarId: "p1" }]);
    expect(g.map((x) => [x.pillarId, x.objs.map((o) => o.id)])).toEqual([["p1", ["c"]], ["p2", ["a"]], [null, ["b"]]]);
  });
});

describe("alignment (F5)", () => {
  it("finds the pillar through supports links and counts coverage", async () => {
    const { alignment, pillarOf } = await import("./strategy");
    const objs = [
      { id: "co", unitId: "u1", pillarId: "grow", supportsKrId: null },
      { id: "dep", unitId: "u2", pillarId: null, supportsKrId: "k-co" },
      { id: "team", unitId: "u7", pillarId: null, supportsKrId: "k-dep" },
      { id: "lost", unitId: "u7", pillarId: null, supportsKrId: null },
    ];
    const krObj = new Map([["k-co", "co"], ["k-dep", "dep"]]);
    expect(pillarOf(objs, krObj, "team")).toBe("grow");
    const a = alignment(objs, krObj, ["grow", "secure"]);
    expect(a.cell("u7", "grow").map((o) => o.id)).toEqual(["team"]);
    expect(a.cell("u7", "none").map((o) => o.id)).toEqual(["lost"]);
    expect(a.coverage).toEqual({ grow: 3, secure: 0, none: 1 });
  });
});

describe("key result due date (design E(d))", () => {
  it("expects progress against the due date inside the period, else the period end", async () => {
    const { krPeriod, krExpectedPct } = await import("./strategy");
    const p = { start: "2026-10-05", weeks: 13 };
    expect(krPeriod(p, null).weeks).toBe(13);
    expect(krPeriod(p, "2026-11-02").weeks).toBe(5);
    expect(krPeriod(p, "2027-06-01").weeks).toBe(13);
    expect(krExpectedPct(p, "2026-10-26", "2026-11-02")).toBe(80);
    expect(krExpectedPct(p, "2026-11-30", "2026-11-02")).toBe(100);
    expect(krExpectedPct(p, "2026-10-26", null)).toBe(31);
  });
});
