import { describe, it, expect } from "vitest";
import { midWeek, confidenceAccuracy, canWriteRetro, retroDone } from "./retro";

const units = [{ id: "u1", parentId: null }, { id: "u3", parentId: "u1" }];
const actor = (leadOf: string[], isAdmin = false) => ({ isAdmin, leadOf }) as never;

describe("retrospective", () => {
  it("compares mid-cycle confidence with the final score", () => {
    expect(midWeek("2026-10-05", 13)).toBe("2026-11-16");
    expect(confidenceAccuracy([{ confidence: 8, score: 0.8 }, { confidence: 6, score: 0.2 }])).toBe(80);
    expect(confidenceAccuracy([{ confidence: null, score: 0.5 }])).toBeNull();
  });
  it("lets leads up the tree and admins write it; done needs all three answers", () => {
    expect(canWriteRetro(actor(["u1"]), "u3", units)).toBe(true);
    expect(canWriteRetro(actor(["u3"]), "u1", units)).toBe(false);
    expect(canWriteRetro(actor([], true), "u3", units)).toBe(true);
    expect(retroDone({ worked: "a", notWorked: "b", change: "" })).toBe(false);
    expect(retroDone({ worked: "a", notWorked: "b", change: "c" })).toBe(true);
  });
});
