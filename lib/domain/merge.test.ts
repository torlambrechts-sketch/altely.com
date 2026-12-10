import { describe, expect, it } from "vitest";
import { mergeText } from "./merge";

describe("description merge (AC20)", () => {
  it("takes the side that changed", () => {
    expect(mergeText("a", "b", "a")).toEqual({ text: "b", merged: false });
    expect(mergeText("a", "a", "c")).toEqual({ text: "c", merged: false });
  });
  it("keeps both people's added lines", () => {
    expect(mergeText("Why\nHow", "Why\nMine\nHow", "Why\nHow\nTheirs")).toEqual({ text: "Why\nMine\nHow\nTheirs", merged: true });
  });
  it("applies a removal from one side and an addition from the other", () => {
    expect(mergeText("a\nb\nc", "a\nc", "a\nb\nc\nd").text).toBe("a\nc\nd");
  });
});
