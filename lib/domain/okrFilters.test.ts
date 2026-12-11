import { describe, it, expect } from "vitest";
import { filterOptions, filtersFromQuery } from "./okrFilters";

describe("shared OKR filters (AC26, AC41)", () => {
  it("collects owners and teams once, sorted by name", () => {
    const r = filterOptions([
      { owner: { id: "p2", name: "Zoe" }, unitId: "u1", unitName: "Sales" },
      { owner: { id: "p1", name: "Ann" }, unitId: "u2", unitName: "Ops" },
      { owner: { id: "p2", name: "Zoe" }, unitId: "u1", unitName: "Sales" },
      { owner: null },
    ]);
    expect(r.owners).toEqual([{ value: "p1", label: "Ann" }, { value: "p2", label: "Zoe" }]);
    expect(r.teams).toEqual([{ value: "u2", label: "Ops" }, { value: "u1", label: "Sales" }]);
  });
  it("reads status, owner and team from the link", () => {
    const q = new URLSearchParams("f.status=at_risk&f.team=u1&f.x=1");
    expect(filtersFromQuery((k) => q.get(k))).toEqual({ status: "at_risk", team: "u1" });
  });
});
