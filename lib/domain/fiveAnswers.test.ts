import { describe, it, expect } from "vitest";
import { fiveAnswers, goalProgress, goalStatus, parseMentions } from "./fiveAnswers";

describe("five answers", () => {
  const d = {
    objectives: [{ id: "o", name: "Grow DACH" }],
    keyResults: [
      { id: "a", name: "German revenue", objectiveId: "o", baseline: 0, current: 10, target: 100, status: "off_track" as const },
      { id: "b", name: "Bundles", objectiveId: "o", baseline: 0, current: 80, target: 100, status: "on_track" as const },
    ],
    initiatives: [{ id: "i", name: "90-day plan", objectiveId: "o", status: "delayed" as const, progress: 45 }],
    kpis: [{ id: "k", name: "Pipeline", status: "off_track" as const }],
  };
  it("collects risks, effort, changes and drivers", () => {
    const r = fiveAnswers(d);
    expect(r.status).toMatchObject({ progress: 45, onTrack: 1, total: 2, attention: 1, delayed: 1 });
    expect(r.atRisk.map((x) => x.title)).toEqual(["German revenue", "90-day plan", "Pipeline"]);
    expect(r.change.map((x) => x.title)).toEqual(["Grow DACH"]);
    expect(r.forward[0]?.title).toBe("Bundles");
    expect(r.effort.map((x) => x.title)).toContain("90-day plan");
  });
});

describe("goals and mentions", () => {
  it("goal progress and status", () => {
    expect(goalProgress({ base: 4, current: 2, target: 1 })).toBe(67);
    expect(goalStatus({ base: 0, current: 10, target: 10 }, "2026-12-31", new Date("2026-01-01"))).toBe("completed");
    expect(goalStatus({ base: 0, current: 1, target: 10 }, "2026-12-31", new Date("2026-01-01"), new Date("2026-12-01"))).toBe("off_track");
  });
  it("finds @mentions", () => {
    expect(parseMentions("@Ida L. and @Jonas H. please", [{ id: "1", name: "Ida L." }, { id: "2", name: "Jonas H." }, { id: "3", name: "Tor L." }])).toEqual(["1", "2"]);
  });
});
