import { describe, it, expect } from "vitest";
import { treeOrder, descendantIds, homeViewForUnit } from "./units";
import { fill, daysAgo } from "./format";

const U = [
  { id: "g", parentId: null, type: "group" as const, sort: 0, name: "Group" },
  { id: "d2", parentId: "g", type: "department" as const, sort: 1, name: "B dept" },
  { id: "d1", parentId: "g", type: "department" as const, sort: 0, name: "A dept" },
  { id: "t1", parentId: "d1", type: "team" as const, sort: 0, name: "Team" },
];

describe("units", () => {
  it("orders the tree depth-first by sort", () => {
    expect(treeOrder(U).map((u) => `${u.id}:${u.depth}`)).toEqual(["g:0", "d1:1", "t1:2", "d2:1"]);
  });
  it("starts at a branch", () => {
    expect(descendantIds(U, "d1")).toEqual(["d1", "t1"]);
  });
  it("maps unit type to Home dashboard", () => {
    expect(homeViewForUnit("department")).toBe("department");
    expect(homeViewForUnit("company")).toBe("team");
    expect(homeViewForUnit("group")).toBe("organization");
  });
  it("fills placeholders and counts days", () => {
    expect(fill("{n} units", { n: 3 })).toBe("3 units");
    expect(daysAgo(new Date(2026, 0, 1, 23), new Date(2026, 0, 3, 1))).toBe(2);
  });
});
