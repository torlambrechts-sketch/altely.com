import { describe, expect, it } from "vitest";
import { deriveMarks, excerpt, noteGroup, noteState, summary } from "./notes";

describe("meeting notes", () => {
  const S = [{ heading: "Updates", body: "All owners checked in except two." }, { heading: "Blockers", body: "Partner onboarding waits on legal review." }, { heading: "Commitments for next week", body: "Close two partner deals; finish runbook update." }];
  it("states, excerpt and summary", () => {
    expect(noteState({ noteSections: [], notes: "", noteStatus: null, date: "2026-12-01" }, "2026-12-06")).toBe("missing");
    expect(noteState({ noteSections: [], notes: "", noteStatus: null, date: "2026-12-09" }, "2026-12-06")).toBe("not_started");
    expect(noteState({ noteSections: S, notes: "", noteStatus: null, date: "2026-12-01" }, "2026-12-06")).toBe("draft");
    expect(excerpt({ noteSections: S, notes: "" }, 20)).toBe("Updates: All owners…");
    expect(summary(S)).toBe("All owners checked in except two. Partner onboarding waits on legal review.");
  });
  it("groups and derives marks from headings", () => {
    expect(noteGroup("2026-12-02", "2026-12-06")).toBe("week");
    expect(noteGroup("2026-11-20", "2026-12-06")).toBe("2026-11");
    let n = 0;
    expect(deriveMarks(S, () => `m${++n}`).map((m) => `${m.kind}:${m.text}`)).toEqual(["risk:Partner onboarding waits on legal review", "task:Close two partner deals; finish runbook update"]);
  });
});
