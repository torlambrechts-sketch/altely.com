import { describe, it, expect } from "vitest";
import { commentKind, dayGroup, areaOf } from "./inbox";

describe("inbox", () => {
  it("how a comment reaches me", () => {
    const c = { authorId: "PW", mentions: [] as string[], threadAuthors: [] as string[], targetFollowed: false };
    expect(commentKind({ ...c, authorId: "TL" }, "TL")).toBeNull();
    expect(commentKind({ ...c, mentions: ["TL"] }, "TL")).toBe("mention");
    expect(commentKind({ ...c, threadAuthors: ["TL"] }, "TL")).toBe("reply");
    expect(commentKind({ ...c, targetFollowed: true }, "TL")).toBe("follow");
    expect(commentKind(c, "TL")).toBeNull();
  });
  it("day groups", () => {
    expect(["2026-12-06T09:00", "2026-12-05T10:00", "2026-12-02", "2026-12-08", "2026-11-20", ""].map((d) => dayGroup(d, "2026-12-06"))).toEqual(["today", "yesterday", "week", "upcoming", "earlier", "earlier"]);
  });
  it("areas", () => expect(["key_result", "kpi", "task", "decision", "unit"].map(areaOf)).toEqual(["strategy", "kpis", "work", "meetings", "org"]));
});
