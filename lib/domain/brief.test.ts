import { describe, it, expect } from "vitest";
import { money, reportedThrough, byMonth, spendHealth, briefAnswers, shareWord, willMiss, eur, yearMonths, type SpendRow, type BriefIni } from "./brief";

const rows: SpendRow[] = [
  { initiativeId: "a", month: "2026-10", plan: 100, actual: 50 },
  { initiativeId: "a", month: "2026-11", plan: 100, actual: 50 },
  { initiativeId: "a", month: "2026-12", plan: 100, actual: null },
];

describe("Executive brief money", () => {
  it("compares actuals with plan through the last reported month", () => {
    expect(reportedThrough(rows)).toBe("2026-11");
    expect(money(rows, "2026-11")).toMatchObject({ planToDate: 200, actual: 100, planYear: 300, variance: -50, shortfall: 100, health: "watch" });
  });
  it("on plan within 10 %, at risk past 50 % under or 20 % over", () => {
    expect([spendHealth(-10), spendHealth(-24), spendHealth(-66), spendHealth(13), spendHealth(25)]).toEqual(["on_plan", "watch", "at_risk", "watch", "at_risk"]);
  });
  it("sums per month and leaves unreported months empty", () => {
    expect(byMonth(rows, ["2026-11", "2026-12"])).toEqual([{ month: "2026-11", plan: 100, actual: 50 }, { month: "2026-12", plan: 100, actual: null }]);
    expect(yearMonths("2026-11")).toHaveLength(12);
  });
  it("answers the four questions", () => {
    const m = (planToDate: number, actual: number) => money([{ initiativeId: "x", month: "2026-01", plan: planToDate, actual }], "2026-01");
    const inis: BriefIni[] = [
      { id: "1", name: "Portal", pillarId: "p1", status: "not_started", progress: 0, due: "2027-03-15", money: m(1800, 600) },
      { id: "2", name: "Germany", pillarId: "p1", status: "delayed", progress: 40, due: "2026-12-15", money: m(550, 420) },
      { id: "3", name: "SOC", pillarId: "p2", status: "in_progress", progress: 80, due: "2026-12-20", money: m(1100, 1240) },
      { id: "4", name: "Pricing", pillarId: "p2", status: "completed", progress: 100, due: "2026-11-20", money: m(200, 190) },
    ];
    const a = briefAnswers(inis, [{ id: "p1", name: "Win" }, { id: "p2", name: "Secure" }], 4);
    expect([a.onPlan, a.total, a.riskPillar?.id, a.atRisk, a.under.map((i) => i.id), a.over.map((i) => i.id), a.look?.id]).toEqual([1, 4, "p1", 1330, ["1", "2"], ["3"], "1"]);
    expect(a.health).toEqual([{ health: "on_plan", n: 1 }, { health: "watch", n: 2 }, { health: "at_risk", n: 1 }]);
    expect(willMiss(inis, "2026-12-08").map((i) => i.id)).toEqual(["2"]);
  });
  it("words a share and money", () => {
    expect([shareWord(1), shareWord(0.7), shareWord(0.5), shareWord(0.33), shareWord(0.1)]).toEqual(["all", "most", "half", "third", "some"]);
    expect([eur(1840), eur(420)]).toEqual(["€1.84m", "€420k"]);
  });
});
