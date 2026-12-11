import { describe, it, expect } from "vitest";
import { canSuggest, canDecide, suggestionError } from "./suggestions";

const a = (viewer = false) => ({ personId: "me", isAdmin: false, leadOf: [], viewer });
describe("suggested edits", () => {
  it("lets people without edit rights suggest; editors decide; board viewers do neither", () => {
    expect(canSuggest(a(), false)).toBe(true);
    expect(canSuggest(a(), true)).toBe(false);
    expect(canSuggest(a(true), false)).toBe(false);
    expect(canDecide(true)).toBe(true);
  });
  it("needs a new, non-empty title", () => {
    expect(suggestionError("Grow", " ")).toBe("suggest.err.title");
    expect(suggestionError("Grow", "Grow ")).toBe("suggest.err.same");
    expect(suggestionError("Grow", "Grow in DACH")).toBeNull();
  });
});

describe("the item's owner (AC21)", () => {
  it("decides suggestions on what they own and does not suggest on it", () => {
    expect(canDecide(false, true)).toBe(true);
    expect(canDecide(false, false)).toBe(false);
    expect(canSuggest({ personId: "p", isAdmin: false, viewer: false, leadOf: [] } as never, false, true)).toBe(false);
  });
});
