import { describe, expect, it } from "vitest";
import { mapLayout, teamsLayout, zoomAt, fitView, gapCount, CARD, KR_LINE } from "./map";

const objs = [
  { id: "o1", pillarId: "p1", krIds: ["k1", "k2"], teams: ["t1", "t2"] },
  { id: "o2", pillarId: "p1", krIds: ["k3"], teams: [] },
  { id: "o3", pillarId: null, krIds: [], teams: ["t3"] },
];

describe("company map (AC31–38)", () => {
  it("lays out levels with a dashed gap card under an objective no team supports", () => {
    const n = mapLayout([{ id: "p1" }], objs, { krs: false, teams: true, gapsOnly: false });
    expect(n.find((x) => x.id === "gap:o2")?.kind).toBe("gap");
    expect(n.filter((x) => x.kind === "team")).toHaveLength(3);
    expect(n.find((x) => x.id === "company")!.y).toBe(0);
    const o1 = n.find((x) => x.id === "o1")!, t1 = n.find((x) => x.id === "team:o1:t1")!;
    expect(t1.y).toBeGreaterThan(o1.y);
    expect(n.find((x) => x.id === "none")?.kind).toBe("pillar");
  });
  it("adds key result cards with the layer, and Show gaps only hides covered objectives", () => {
    expect(mapLayout([{ id: "p1" }], objs, { krs: true, teams: true, gapsOnly: false }).filter((x) => x.kind === "kr")).toHaveLength(3);
    expect(mapLayout([{ id: "p1" }], objs, { krs: false, teams: true, gapsOnly: true }).filter((x) => x.kind === "objective").map((x) => x.id)).toEqual(["o2"]);
  });
  it("zooms around the cursor within 25–200% and fits the cards", () => {
    const v = zoomAt({ scale: 1, x: 0, y: 0 }, 2, 100, 100);
    expect(v).toEqual({ scale: 2, x: -100, y: -100 });
    expect(zoomAt(v, 4, 0, 0).scale).toBe(2);
    expect(zoomAt({ scale: 0.3, x: 0, y: 0 }, 0.5, 0, 0).scale).toBe(0.25);
    expect(fitView([{ x: 0, y: 0, w: CARD.w, h: CARD.h }], 2000, 1000).scale).toBe(2);
  });
  it("counts company key results with no team", () => {
    expect(gapCount(objs, new Set(["k1"]))).toEqual({ none: 2, all: 3 });
  });
});

import { treeLayout } from "./map";
describe("org chart layout", () => {
  it("centres a parent over its children", () => {
    const p = treeLayout([{ id: "a", parentId: null }, { id: "b", parentId: "a" }, { id: "c", parentId: "a" }]);
    const at = (id: string) => p.find((n) => n.id === id)!;
    expect(at("a").x).toBe((at("b").x + at("c").x) / 2);
    expect(at("b").y).toBeGreaterThan(at("a").y);
    expect(at("c").parent).toBe("a");
  });
});

describe("F22 map options (AC31, AC101)", () => {
  const two = [{ id: "o1", pillarId: "p1", krIds: ["k1", "k2"], teams: ["t1"] }, { id: "o2", pillarId: "p1", krIds: ["k3"], teams: [] }];
  it("Depth 3 leaves out priorities; objectives hang off the company", () => {
    const p = mapLayout([{ id: "p1" }], two, { krs: false, teams: true, gapsOnly: false, depth: 3 });
    expect(p.some((n) => n.kind === "pillar")).toBe(false);
    expect(p.find((n) => n.id === "o1")!.parent).toBe("company");
    expect(mapLayout([{ id: "p1" }], two, { krs: false, teams: true, gapsOnly: false, depth: 4 }).some((n) => n.kind === "pillar")).toBe(true);
  });
  it("an expanded objective grows by its key results and pushes the teams down", () => {
    const base = mapLayout([], two, { krs: false, teams: true, gapsOnly: false, depth: 3, h: 160 });
    const open = mapLayout([], two, { krs: false, teams: true, gapsOnly: false, depth: 3, h: 160, expanded: new Set(["o1"]) });
    expect(open.find((n) => n.id === "o1")!.h).toBe(160 + 2 * KR_LINE + 8);
    expect(open.find((n) => n.kind === "team")!.y - base.find((n) => n.kind === "team")!.y).toBe(2 * KR_LINE + 8);
  });
  it("Teams: one card per team under the company", () => {
    const p = teamsLayout([{ id: "u1" }, { id: "u2" }]);
    expect(p.filter((n) => n.kind === "unit").map((n) => n.parent)).toEqual(["company", "company"]);
    expect(p.find((n) => n.id === "company")!.x).toBe((CARD.w + CARD.gapX) / 2);
  });
});
