import { describe, it, expect } from "vitest";
import { months, shiftMonth, load, fit, healthQuad, type PfAlloc, type PfItem } from "./portfolio";

const items: PfItem[] = [{ id: "a", rank: 1, stage: "in_delivery", done: false }, { id: "b", rank: 2, stage: "approved", done: false }, { id: "c", rank: 3, stage: "closed", done: false }];
const al: PfAlloc[] = [
  { workspaceId: "a", personId: "LV", role: "", pct: 30, from: "2027-01", to: "2027-02" },
  { workspaceId: "b", personId: "LV", role: "", pct: 20, from: "2027-02", to: "2027-03" },
  { workspaceId: "b", personId: null, role: "Analyst", pct: 100, from: "2027-03", to: "2027-03" },
  { workspaceId: "c", personId: "LV", role: "", pct: 90, from: "2027-01", to: "2027-03" },
];
const ms = months("2027-01", 3);

describe("portfolio", () => {
  it("months and shifts", () => {
    expect(ms).toEqual(["2027-01", "2027-02", "2027-03"]);
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2027-03-31", -1)).toBe("2027-02-28");
  });
  it("loads people per month, ignoring closed work", () => {
    expect(load(items, al, ms).LV).toEqual({ "2027-01": 30, "2027-02": 50, "2027-03": 20 });
  });
  it("flags the overloaded month on the lower-priority item", () => {
    const f = fit(items, al, ms, () => 40);
    expect(f.a).toEqual([]);
    expect(f.b).toEqual([{ who: "LV", month: "2027-02", value: 50, cap: 40 }, { who: "@Analyst", month: "2027-03", role: true }]);
    expect(f.c).toBeNull();
  });
});
describe("portfolio health quad", () => {
  it("rates time, budget and people", () => {
    const q = healthQuad({ end: "2027-03-31", baselineEnd: "2027-02-28", milestones: [{ date: "2026-12-04" }], budget: { approved: 950, forecast: 1020 }, fit: "hire" }, "2026-12-06");
    expect([q.scope.tone, q.time.tone, q.budget.tone, q.people.tone]).toEqual(["on", "off", "risk", "risk"]);
    expect(healthQuad({ end: "2027-02-28", baselineEnd: null, milestones: [], budget: null, fit: "fit" }, "2026-12-06").time.tone).toBe("on");
  });
});
