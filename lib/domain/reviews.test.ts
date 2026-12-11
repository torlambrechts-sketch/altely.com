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
import { describe as d2, it as i2, expect as e2 } from "vitest";
import { reviewMoveError, canSeeReview, decisionItems } from "./reviews";
d2("review states (F10)", () => {
  i2("draft → scheduled needs a date not in the past", () => {
    e2(reviewMoveError("draft", "scheduled", { on: null, today: "2026-12-11" })).toBe("review.err.date");
    e2(reviewMoveError("draft", "scheduled", { on: "2026-12-01", today: "2026-12-11" })).toBe("review.err.date");
    e2(reviewMoveError("draft", "scheduled", { on: "2026-12-18", today: "2026-12-11" })).toBeNull();
  });
  i2("only forward moves", () => {
    e2(reviewMoveError("scheduled", "held")).toBeNull();
    e2(reviewMoveError("held", "published")).toBeNull();
    e2(reviewMoveError("published", "draft")).toBe("review.err.state");
    e2(reviewMoveError("draft", "held")).toBe("review.err.state");
  });
  i2("board viewers see published only", () => {
    const viewer = { personId: "p", isAdmin: false, leadOf: [], memberOf: [], viewer: true } as never;
    e2(canSeeReview(viewer, "held")).toBe(false); e2(canSeeReview(viewer, "published")).toBe(true);
  });
  i2("decisions default to Open with no owner", () => e2(decisionItems(["Hire"], [])).toEqual([{ text: "Hire", ownerId: null, dueOn: null, done: false }]));
});

import { reviewReminderDue } from "./reviews";
d2("review reminder (F10)", () => {
  i2("the day before only", () => {
    const now = new Date("2026-12-11T08:00:00Z");
    e2(reviewReminderDue("2026-12-12", now)).toBe(true);
    e2(reviewReminderDue("2026-12-11", now)).toBe(false);
    e2(reviewReminderDue(null, now)).toBe(false);
  });
});

import { canRunReviewTimer } from "./reviews";
d2("review timer (F10)", () => {
  i2("the scribe or a lead runs it", () => {
    const member = { personId: "p1", isAdmin: false, leadOf: [] };
    e2(canRunReviewTimer(member, "p1", "p1")).toBe(true);
    e2(canRunReviewTimer(member, "p1", "p2")).toBe(false);
    e2(canRunReviewTimer(member, "p1", null)).toBe(false);
  });
});
