import { describe, expect, it } from "vitest";
import { ckInfo, weekFlow, weekStart, dueFriday, moveOf, type CkItem, type CkEntry } from "./checkins";

const item = (o: Partial<CkItem> = {}): CkItem => ({ key: "ini:i1", type: "initiative", id: "i1", name: "Germany 90-day plan", parent: "", pillarId: "p1", ownerId: "PW", status: "off_track", progress: 45, start: "2026-10-15", due: "2026-12-15", ...o });
const ck = (o: Partial<CkEntry> = {}): CkEntry => ({ key: "ini:i1", at: "2026-12-02", by: "PW", status: "at_risk", prev: "on_track", confidence: 2, note: "", next: "", ...o });

describe("check-ins", () => {
  it("flags status, pace, overdue and silence; checked in this week", () => {
    const i = ckInfo(item(), [ck()], "2026-12-06");
    expect(i.flags.map((f) => f.flag)).toEqual(["off", "pace"]);
    expect(i.gap).toBe(45 - 85); // 52 of 61 days gone
    expect(i.doneWk).toBe(true);
    const s = ckInfo(item({ status: "on_track", progress: 90, due: "2026-12-01" }), [], "2026-12-06");
    expect(s.flags).toEqual([{ flag: "over", n: 5 }, { flag: "stale", n: undefined }]);
  });
  it("week flow: first status before, last status now, slips", () => {
    const f = weekFlow([ck({ at: "2026-12-01" }), ck({ at: "2026-12-03", status: "off_track" }), ck({ key: "obj:o2", status: "on_track", prev: "on_track" }), ck({ key: "old", at: "2026-11-20" })],
      [{ key: "ini:i1", at: "2026-12-01", before: "2026-12-10", after: "2026-12-31" }], "2026-12-06");
    expect(f.rows.map((r) => [r.key, r.from, r.to, r.move])).toEqual([["ini:i1", "on_track", "off_track", "worse"], ["obj:o2", "on_track", "on_track", "same"]]);
    expect(f.rows[0]!.slip?.after).toBe("2026-12-31");
    expect([f.checkIns, f.moves, f.slipped.length]).toEqual([3, 1, 1]);
  });
  it("weeks and moves", () => {
    expect([weekStart("2026-12-06"), dueFriday("2026-12-06")]).toEqual(["2026-11-30", "2026-12-04"]);
    expect([moveOf("at_risk", "on_track"), moveOf("on_track", "completed"), moveOf("not_started", "on_track")]).toEqual(["better", "better", "same"]);
  });
});
