import { describe, expect, it } from "vitest";
import { backlogHealth, coverageRole, coverageState, keptRate, lifecycle, rhythm } from "./teams";

describe("teams rules", () => {
  const team = { id: "t", leadId: "lead", members: ["lead", "m"], supports: ["o9"] };
  it("coverage role: lead owns, member owns or moves it, or a team objective supports it", () => {
    expect(coverageRole(team, { id: "k", objectiveId: "o", ownerId: "lead" }, [], [])).toBe("owner");
    expect(coverageRole(team, { id: "k", objectiveId: "o", ownerId: "m" }, [], [])).toBe("helps");
    expect(coverageRole(team, { id: "k", objectiveId: "o", ownerId: "x" }, [{ id: "i", keyResultId: "k", ownerId: "m" }], [])).toBe("helps");
    expect(coverageRole(team, { id: "k", objectiveId: "o", ownerId: "x" }, [{ id: "i", keyResultId: "k", ownerId: "x" }], [{ ownerId: "m", initiativeId: "i", done: false }])).toBe("helps");
    expect(coverageRole(team, { id: "k", objectiveId: "o9", ownerId: "x" }, [], [])).toBe("helps");
    expect(coverageRole(team, { id: "k", objectiveId: "o", ownerId: "x" }, [], [])).toBeNull();
  });
  it("coverage state", () => {
    expect(coverageState(["owner", "helps"])).toBe("owned");
    expect(coverageState(["owner", "owner"])).toBe("shared");
    expect(coverageState([null, "helps"])).toBe("helpers");
    expect(coverageState([null])).toBe("none");
  });
  it("rhythm counts renegotiated as kept and leaves open out", () => {
    const r = rhythm([{ week: "w", status: "kept" }, { week: "w", status: "renegotiated" }, { week: "w", status: "missed" }, { week: "w", status: "open" }], ["w"]);
    expect(r[0]).toMatchObject({ made: 4, kept: 1, renegotiated: 1, missed: 1, open: 1, rate: 67 });
    expect(keptRate([{ status: "open" }])).toBeNull();
  });
  it("backlog health and lifecycle", () => {
    const h = backlogHealth([{ lane: "now", keyResultId: "k", ownerId: "a" }, { lane: "now", keyResultId: null, ownerId: null }, { lane: "now", keyResultId: "k", ownerId: "a" }, { lane: "now", keyResultId: "k", ownerId: "a" }, { lane: "done", keyResultId: null, ownerId: null }]);
    expect(h).toEqual({ linked: 3, open: 4, now: 4, overLimit: true, noOwner: 1 });
    expect(lifecycle("running", "2027-02-28", "2026-12-09")).toEqual({ index: 3, daysLeft: 81 });
  });
});
