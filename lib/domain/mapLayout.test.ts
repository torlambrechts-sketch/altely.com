import { describe, it, expect } from "vitest";
import { planScore, scoreTone, layoutTree } from "./mapLayout";

describe("map layout", () => {
  it("scores plans out of 10", () => {
    expect(planScore([])).toBeNull();
    expect(planScore(["on_track", "at_risk", "off_track"])).toBe(5.5);
    expect([scoreTone(7.8), scoreTone(5), scoreTone(1.5), scoreTone(null)]).toEqual(["on_track", "at_risk", "off_track", "not_started"]);
  });
  it("lays a tree out left to right; parents centre on their children; closed branches hide", () => {
    const n = [{ id: "g", parentId: null }, { id: "a", parentId: "g" }, { id: "b", parentId: "g" }, { id: "a1", parentId: "a" }];
    const s = { w: 100, h: 50, gx: 20, gy: 10, pad: 0 };
    const all = layoutTree(n, () => true, s);
    expect(all.pos).toEqual({ a1: { x: 240, y: 0, depth: 2 }, a: { x: 120, y: 0, depth: 1 }, b: { x: 120, y: 60, depth: 1 }, g: { x: 0, y: 30, depth: 0 } });
    const closed = layoutTree(n, (id) => id !== "g", s);
    expect(Object.keys(closed.pos)).toEqual(["g"]);
  });
});

import { deepestUnit } from "./mapLayout";
describe("deepest unit", () => {
  const units = [{ id: "g", parentId: null, leadId: "TL" }, { id: "d", parentId: "g", leadId: "MO" }, { id: "t", parentId: "d", leadId: "EB" }];
  it("picks the deepest membership, else the root", () => {
    expect(deepestUnit(units, [{ unitId: "d", personId: "PW" }, { unitId: "t", personId: "PW" }], "PW")).toBe("t");
    expect(deepestUnit(units, [], "MO")).toBe("d");
    expect(deepestUnit(units, [], "XX")).toBe("g");
  });
});
