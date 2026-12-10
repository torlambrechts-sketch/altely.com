import { describe, it, expect } from "vitest";
import { parseSlackCommand, slackList } from "./slack";

describe("Slack /checkin (F15)", () => {
  it("parses list, help and check-ins", () => {
    expect(parseSlackCommand("")).toEqual({ kind: "list" });
    expect(parseSlackCommand("help")).toEqual({ kind: "help" });
    expect(parseSlackCommand("2 14 7 Two more playbooks")).toEqual({ kind: "checkin", n: 2, value: 14, confidence: 7, note: "Two more playbooks" });
    expect(parseSlackCommand("1 1,250,000")).toEqual({ kind: "checkin", n: 1, value: 1250000, confidence: null, note: "" });
    expect(parseSlackCommand("1 3 12 notes")).toEqual({ kind: "checkin", n: 1, value: 3, confidence: null, note: "12 notes" });
    expect(parseSlackCommand("hello")).toEqual({ kind: "error" });
  });
  it("numbers the list", () => {
    expect(slackList([{ title: "A", valueText: "1", targetText: "3", due: true }])).toBe("1. A (1 of 3) · due");
  });
});
