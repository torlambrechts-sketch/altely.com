import { describe, it, expect } from "vitest";
import { treeInfo } from "./tree";

const rows = [{ k: "o", p: null }, { k: "a", p: "o" }, { k: "a1", p: "a" }, { k: "b", p: "o" }, { k: "x", p: null }];
const info = (c: string[]) => treeInfo(rows, (r) => r.k, (r) => r.p, new Set(c));

describe("treeInfo", () => {
  it("gives depth and children", () => {
    const m = info([]);
    expect(rows.map((r) => m.get(r.k)!.depth)).toEqual([0, 1, 2, 1, 0]);
    expect(rows.filter((r) => m.get(r.k)!.hasChildren).map((r) => r.k)).toEqual(["o", "a"]);
  });
  it("hides everything under a collapsed row", () => {
    const m = info(["o"]);
    expect(rows.filter((r) => !m.get(r.k)!.hidden).map((r) => r.k)).toEqual(["o", "x"]);
    expect(rows.filter((r) => !info(["a"]).get(r.k)!.hidden).map((r) => r.k)).toEqual(["o", "a", "b", "x"]);
  });
});
