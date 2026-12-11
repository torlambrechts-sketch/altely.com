import { describe, it, expect } from "vitest";
import { othersHere, timeLeft, staleEdit, TARGET_RE } from "./presence";

describe("presence and timer", () => {
  it("lists others seen in the last 10 seconds", () => {
    const now = new Date("2026-12-10T12:00:10Z");
    const r = othersHere([{ personId: "me", seenAt: now }, { personId: "a", seenAt: new Date("2026-12-10T12:00:05Z") }, { personId: "b", seenAt: new Date("2026-12-10T11:59:59Z") }], "me", now);
    expect(r.map((x) => x.personId)).toEqual(["a"]);
    expect(TARGET_RE.test("kr:abc-1")).toBe(true);
    expect(TARGET_RE.test("x:1")).toBe(false);
  });
  it("counts down and refuses stale edits", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    expect(timeLeft(new Date("2026-12-10T12:01:05Z"), now)).toEqual({ seconds: 65, text: "1:05" });
    expect(timeLeft(new Date("2026-12-10T11:00:00Z"), now).seconds).toBe(0);
    expect(staleEdit(now.getTime(), new Date("2026-12-10T12:00:05Z"))).toBe(true);
    expect(staleEdit(now.getTime(), new Date("2026-12-10T11:59:00Z"))).toBe(false);
    expect(staleEdit(null, now)).toBe(false);
  });
});

import { canFacilitate, canWriteNotes } from "./presence";
describe("session roles (P14)", () => {
  it("leads or the named facilitator run steps", () => {
    expect(canFacilitate(true, "p", null)).toBe(true);
    expect(canFacilitate(false, "p", "p")).toBe(true);
    expect(canFacilitate(false, "p", "q")).toBe(false);
  });
  it("the scribe or a facilitator writes notes", () => {
    expect(canWriteNotes(false, "p", "p")).toBe(true);
    expect(canWriteNotes(false, "p", null)).toBe(false);
    expect(canWriteNotes(true, "p", null)).toBe(true);
  });
});
