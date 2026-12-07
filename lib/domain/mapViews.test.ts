import { describe, expect, it } from "vitest";
import { initiativeKrs, passStatus, defaultObjective, objectiveWeb, viewerChain, monthAxis, riskLayout, laneOf, contribPath } from "./mapViews";

describe("map views", () => {
  it("filters by status, with needs attention", () => {
    expect(passStatus("att", "at_risk")).toBe(true);
    expect(passStatus("att", "on_track")).toBe(false);
    expect(passStatus("", "on_track")).toBe(true);
  });
  it("opens on the first off-track objective", () => {
    const st = (id: string) => (id === "b" ? "off_track" : "on_track");
    expect(defaultObjective([{ id: "a" }, { id: "b" }], st)?.id).toBe("b");
    expect(defaultObjective([{ id: "a" }, { id: "b" }], st, "a")?.id).toBe("a");
  });
  it("builds the objective web", () => {
    const w = objectiveWeb("o1", {
      objectives: [{ id: "o1", supportsId: null }, { id: "o2", supportsId: "o1" }],
      keyResults: [{ id: "k1", objectiveId: "o1" }], initiatives: [{ id: "i1", objectiveId: "o1" }, { id: "i2", objectiveId: "o2" }],
      kpis: [{ id: "m1", objectiveId: "o1" }],
      deps: [{ from: { type: "task", id: "t3" }, to: { type: "initiative", id: "i1" }, kind: "blocks" }, { from: { type: "initiative", id: "i1" }, to: { type: "initiative", id: "i2" }, kind: "depends_on" }],
      krLead: {},
    });
    expect(w.contributors).toEqual(["o2"]);
    expect(w.measures).toEqual(["k1"]);
    expect(w.rel.map((r) => `${r.id}:${r.label}`)).toEqual(["m1:lead", "t3:blocks", "i2:depends_on"]);
  });
  it("lights the chain of an initiative", () => {
    const R = viewerChain("initiative:i1", { keyResults: [{ id: "k1", objectiveId: "o1" }], initiatives: [{ id: "i1", objectiveId: "o1" }], tasks: [{ id: "t1", initiativeId: "i1" }, { id: "t2", initiativeId: null }], iniKr: { i1: "k1" } })!;
    expect([...R].sort()).toEqual(["initiative:i1", "key_result:k1", "objective:o1", "task:t1"]);
  });
  it("places risks on a six-month axis", () => {
    const ax = monthAxis("2026-12-06");
    expect(ax.months.map((m) => m.month)).toEqual([9, 10, 11, 0, 1, 2]);
    const L = riskLayout([{ key: "a", start: "2026-10-01" }, { key: "b", start: "2026-10-05" }, { key: "c", start: "2026-12-01" }], "2026-12-01", { width: 1200, card: 190, rowH: 100, top: 40 });
    expect(L.pos.a!.y).toBe(40);
    expect(L.pos.b!.y).toBe(140);
    expect(L.pos.c!.y).toBe(40);
    expect(Math.round(L.today)).toBe(Math.round(L.pos.c!.x));
  });
  it("finds lanes and contribution paths", () => {
    const units = [{ id: "g", parentId: null, type: "group", leadId: "a" }, { id: "s", parentId: "g", type: "department", leadId: "b" }, { id: "f", parentId: "g", type: "department", leadId: null }];
    expect(laneOf(units, [{ unitId: "f", personId: "b" }], "b")).toBe("f");
    expect(laneOf(units, [], "b")).toBe("s");
    expect(laneOf(units, [], "a")).toBe("g");
    expect([...contribPath("b", [{ id: "a", supportsId: null }, { id: "b", supportsId: "a" }, { id: "c", supportsId: "b" }])!].sort()).toEqual(["a", "b", "c"]);
  });
  it("an initiative moves its own key result, else its objective's first", () => {
    expect(initiativeKrs([{ id: "i1", objectiveId: "o1" }, { id: "i2", objectiveId: "o1" }], [{ id: "k1", objectiveId: "o1" }, { id: "k2", objectiveId: "o1" }], { i2: "k2" })).toEqual({ i1: "k1", i2: "k2" });
  });
});
