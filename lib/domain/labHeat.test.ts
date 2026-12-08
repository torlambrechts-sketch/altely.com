import { describe, it, expect } from "vitest";
import { heatGrid, cellStatus, deptOf, COMPANY, type HeatInput } from "./labHeat";

const d: HeatInput = {
  rootId: "u1",
  pillars: [{ id: "p1", name: "Win", ownerId: "a", status: "at_risk", progress: 30 }, { id: "p2", name: "People", ownerId: "a" }],
  units: [{ id: "u1", name: "Group", parentId: null, leadId: "a" }, { id: "u2", name: "Sales", parentId: "u1", leadId: "b" }, { id: "u3", name: "Sales DE", parentId: "u2", leadId: "c" }, { id: "u4", name: "Ops", parentId: "u1", leadId: "d" }],
  objectives: [
    { id: "o1", name: "Grow DACH", ownerId: "a", unitId: null, pillarId: "p1", supportsId: null, due: null, status: "at_risk", progress: 40 },
    { id: "o2", name: "Partner channel", ownerId: "b", unitId: "u2", pillarId: "p1", supportsId: "o1", due: null, status: "off_track", progress: 20 },
    { id: "o3", name: "Sign partners", ownerId: "c", unitId: "u3", pillarId: "p1", supportsId: "o2", due: null, status: "on_track", progress: 50 },
  ],
  krs: [],
  initiatives: [
    { id: "i1", objectiveId: "o1", name: "Partner program", ownerId: "a", status: "on_track", raw: "in_progress", progress: 30, start: null, due: null },
    { id: "i2", objectiveId: "o3", name: "Hamburg", ownerId: "c", status: "at_risk", raw: "in_progress", progress: 10, start: null, due: null },
  ],
  tasks: [{ id: "t1", initiativeId: "i1", name: "Call", ownerId: "c", status: "done", due: null }, { id: "t2", initiativeId: "i1", name: "Draft", ownerId: null, status: "to_do", due: null }],
  homeUnit: { a: "u1", b: "u2", c: "u3", d: "u4" },
  people: [{ id: "a", name: "Ann" }, { id: "b", name: "Ben" }, { id: "c", name: "Cy" }],
};
const o = { rows: "pillar" as const, cols: "department" as const, dept: "", q: "" };

describe("Lab heat map", () => {
  it("pillars × departments: a team's objective sits in its department's column", () => {
    const g = heatGrid(d, o);
    expect(g.cols.map((c) => c.key)).toEqual([COMPANY, "u2", "u4"]);
    expect(g.rows.map((r) => r.id)).toEqual(["p1", "p2"]);
    expect(g.rows[0]!.cells[COMPANY]!.map((x) => x.id)).toEqual(["o1"]);
    expect(g.rows[0]!.cells.u2!.map((x) => x.id)).toEqual(["o2", "o3"]);
    expect(cellStatus(g.rows[0]!.cells.u2!)).toBe("off_track");
    expect(deptOf(d, "u3")).toBe("u2");
  });
  it("by unit, the team gets its own column in org order", () => {
    expect(heatGrid(d, { ...o, cols: "unit" }).cols.map((c) => c.key)).toEqual([COMPANY, "u2", "u3", "u4"]);
  });
  it("objectives × departments lists the initiatives that ladder up to each company objective", () => {
    const g = heatGrid(d, { ...o, rows: "objective" });
    expect(g.rows.map((r) => r.id)).toEqual(["o1"]);
    expect(g.rows[0]!.cells[COMPANY]!.map((x) => x.id)).toEqual(["i1"]);
    expect(g.rows[0]!.cells.u2!.map((x) => x.id)).toEqual(["i2"]);
  });
  it("initiatives list their tasks in the owner's department column; owners as columns", () => {
    const g = heatGrid(d, { ...o, rows: "initiative" });
    expect(g.rows[0]!.cells.u2!.map((x) => x.id)).toEqual(["t1"]);
    expect(g.rows[0]!.cells[COMPANY]!.map((x) => x.id)).toEqual(["t2"]);
    expect(heatGrid(d, { ...o, rows: "initiative", cols: "owner" }).cols.map((c) => c.key)).toEqual(["c"]);
  });
  it("the department filter keeps the company and that department; search keeps matching rows", () => {
    expect(heatGrid(d, { ...o, dept: "u2", cols: "unit" }).cols.map((c) => c.key)).toEqual([COMPANY, "u2", "u3"]);
    expect(heatGrid(d, { ...o, rows: "initiative", dept: "u4" }).rows).toEqual([]);
    expect(heatGrid(d, { ...o, q: "sign" }).rows.map((r) => r.id)).toEqual(["p1"]);
  });
});
