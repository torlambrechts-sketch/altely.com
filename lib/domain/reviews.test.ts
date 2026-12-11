import { describe, it, expect } from "vitest";
import { canPublishReview, canSeeLiveReview, reviewIsEmpty, sessionSummary } from "./reviews";

describe("reviews and sessions (AC24, AC25)", () => {
  it("leads and admins publish; board viewers see published reviews only", () => {
    expect(canPublishReview({ personId: "a", isAdmin: true, leadOf: [] })).toBe(true);
    expect(canPublishReview({ personId: "l", isAdmin: false, leadOf: ["u1"] })).toBe(true);
    expect(canPublishReview({ personId: "m", isAdmin: false, leadOf: [] })).toBe(false);
    expect(canSeeLiveReview({ personId: "b", isAdmin: false, leadOf: [], viewer: true })).toBe(false);
    expect(reviewIsEmpty({ moved: [], atRisk: [], decisions: [] })).toBe(true);
  });
  it("keeps the session's ideas, most votes first", () => {
    expect(sessionSummary([{ title: "B", votes: 1, objectiveId: null }, { title: "A", votes: 3, objectiveId: "o" }]).map((x) => x.title)).toEqual(["A", "B"]);
  });
});
