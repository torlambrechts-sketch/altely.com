import { describe, it, expect } from "vitest";
import { digestFor, digestLines } from "./digest";
import type { Kr, CheckIn } from "./okr";

const kr = (id: string, owner: string, obj = "o1"): Kr => ({ id, objectiveId: obj, unitId: "u", title: id, ownerId: owner, contributorIds: [], format: "count", startValue: 0, target: 10 });
const ci = (k: string, value: number, status: CheckIn["status"]): CheckIn => ({ id: k + value, keyResultId: k, authorId: null, week: "2026-12-07", value, status, note: "", createdAt: new Date() });

describe("weekly digest (F12)", () => {
  it("counts my key results by status and gives followed objectives' progress", () => {
    const krs = [kr("a", "p1"), kr("b", "p1"), kr("c", "p2", "o2")];
    const d = digestFor("p1", krs, [ci("a", 5, "on_track"), ci("c", 2, "off_track")], "2026-12-07", [{ id: "o2", title: "Grow" }])!;
    expect(d).toMatchObject({ on: 1, risk: 0, off: 0, none: 1, followed: [{ title: "Grow", progress: 20 }] });
    expect(digestLines(d).followed).toBe("Grow 20%");
  });
  it("skips people with nothing to report", () => {
    expect(digestFor("p9", [kr("a", "p1")], [], "2026-12-07", [])).toBeNull();
  });
});
