import { describe, expect, it } from "vitest";
import { periodEnd, span, dateAt, dueError, nudge } from "./timeline";

describe("timeline (AC28)", () => {
  const s = "2026-10-05", e = periodEnd(s, 13);
  it("computes the period end and bar width", () => {
    expect(e).toBe("2027-01-03");
    expect(span(s, e, e).width).toBe(100);
    expect(span(s, e, s).width).toBeCloseTo(1.1, 1);
  });
  it("maps a point on the track to a day and keeps due dates in the period", () => {
    expect(dateAt(s, e, 0)).toBe(s);
    expect(dateAt(s, e, 1)).toBe(e);
    expect(dateAt(s, e, 2)).toBe(e);
    expect(dueError("2027-02-01", s, e)).toBe("timeline.err.outside");
    expect(dueError("x", s, e)).toBe("timeline.err.date");
    expect(dueError("2026-11-01", s, e)).toBeNull();
    expect(nudge(e, 7, s, e)).toBe(e);
    expect(nudge("2026-11-01", -7, s, e)).toBe("2026-10-25");
  });
});

describe("objective tone and month ticks", async () => {
  const { objectiveTone, monthTicks } = await import("./timeline");
  it("takes the worst key result status", () => {
    expect(objectiveTone([])).toBe("ns");
    expect(objectiveTone(["on_track", "at_risk"])).toBe("risk");
    expect(objectiveTone(["off_track", "at_risk"])).toBe("off");
    expect(objectiveTone(["on_track", null])).toBe("on");
  });
  it("lists the months inside the period", () => {
    expect(monthTicks("2026-10-05", "2027-01-03").map((x) => x.at)).toEqual(["2026-10-05", "2026-11-01", "2026-12-01", "2027-01-01"]);
  });
});
