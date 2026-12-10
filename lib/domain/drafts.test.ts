import { describe, it, expect } from "vitest";
import { draftOkr, draftReview, objectiveFrom, OkrDraft } from "./drafts";

describe("drafts", () => {
  it("drafts an OKR from a goal using the closest library template", () => {
    const d = draftOkr("grow our sales pipeline.");
    expect(d.objective).toBe("Grow our sales pipeline");
    expect(d.krs[0]?.title).toBe("Qualified pipeline created");
    expect(d.krs.every((k) => k.start !== undefined)).toBe(true);
    expect(OkrDraft.safeParse(d).success).toBe(true);
    expect(draftOkr("zzz qqq").krs).toHaveLength(3);
    expect(objectiveFrom("  a  b!! ")).toBe("A b");
  });
  it("drafts a review: moved, at risk with notes, decisions", () => {
    const r = draftReview({ week: 10, weeks: 12, expected: 80,
      objectives: [{ title: "Ship", unitName: "Eng", progress: 50, gap: -30 }, { title: "Sell", unitName: "Sales", progress: 78, gap: -2 }],
      attention: [{ title: "Uptime", owner: "Ana", reasons: ["Off track"], note: "Outage on Monday" }],
      moved: [{ title: "A", from: 10, to: 30 }, { title: "B", from: 5, to: 5 }, { title: "C", from: 40, to: 35 }] });
    expect(r.moved).toEqual(["A: 10% → 30% (+20 points)", "C: 40% → 35% (-5 points)"]);
    expect(r.atRisk[0]).toContain("Outage on Monday");
    expect(r.decisions).toHaveLength(2);
    expect(r.decisions[0]).toContain("Ship (Eng) is 30 points behind");
  });
});
