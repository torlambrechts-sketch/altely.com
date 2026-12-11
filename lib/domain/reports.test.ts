import { describe, expect, it } from "vitest";
import { weekCompletion, checkInRate, rateTone, rollup, toCsv, meanRate } from "./reports";
import type { CheckIn, Kr } from "./okr";

const kr = (id: string): Kr => ({ id, objectiveId: "o", unitId: "u", title: id, ownerId: null, contributorIds: [], format: "count", startValue: 0, target: 10 });
const ci = (k: string, week: string, value: number, status: CheckIn["status"] = "on_track"): CheckIn => ({ id: k + week, keyResultId: k, authorId: null, week, value, status, note: "", createdAt: new Date(`${week}T10:00:00Z`) });
const krs = [kr("a"), kr("b")];
const cis = [ci("a", "2026-11-30", 5), ci("a", "2026-12-07", 6), ci("b", "2026-12-07", 2, "off_track")];

describe("reports", () => {
  it("counts team completion for the week (6 of 8)", () => {
    expect(weekCompletion(krs, cis, "2026-11-30")).toEqual({ done: 1, total: 2 });
    expect(weekCompletion(krs, cis, "2026-12-07")).toEqual({ done: 2, total: 2 });
  });
  it("measures the check-in rate per week and colours it", () => {
    expect(checkInRate(krs, cis, "2026-11-30")).toBe(50);
    expect(checkInRate(krs, cis, "2026-12-07")).toBe(100);
    expect(checkInRate([], cis, "2026-12-07")).toBeNull();
    expect([rateTone(90), rateTone(60), rateTone(10), rateTone(null)]).toEqual(["on", "risk", "off", "ns"]);
    expect(meanRate([50, null, 100])).toBe(75);
  });
  it("rolls up a group", () => {
    const r = rollup(krs, cis, "2026-12-07", ["2026-11-30", "2026-12-07"]);
    expect(r).toMatchObject({ krs: 2, progress: 40, onShare: 50, rate: 100, rates: [50, 100], avgRate: 75 });
  });
  it("writes safe CSV", () => {
    expect(toCsv([["Team", "Note"], ["Sales", 'Said "hi", then left'], ["=SUM(A1)", 3]])).toBe('Team,Note\r\nSales,"Said ""hi"", then left"\r\n\'=SUM(A1),3\r\n');
  });
});
