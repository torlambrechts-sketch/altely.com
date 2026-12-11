import { describe, it, expect } from "vitest";
import { askIntent, askAnswer, isQuestion, type AskItem } from "./ask";

const items: AskItem[] = [
  { kind: "kr", id: "k1", label: "German revenue", status: "off_track", ownerId: "p1", checkedIn: true, href: "" },
  { kind: "kr", id: "k2", label: "Partner pipeline", status: "at_risk", ownerId: "p2", checkedIn: false, href: "" },
  { kind: "obj", id: "o1", label: "Grow in DACH", sub: "Northwind Group", href: "" },
  { kind: "person", id: "p1", label: "Paul W.", href: "" },
];

describe("Ask Altely (top bar search and questions)", () => {
  it("reads a status, mine and no check-in from a question", () => {
    expect(askIntent("What is off track?")).toEqual({ status: "off_track", words: [] });
    expect(askIntent("which of my key results are at risk")).toEqual({ status: "at_risk", mine: true, words: [] });
    expect(askIntent("no check-in yet")).toMatchObject({ noCheckIn: true, words: [] });
    expect(isQuestion(askIntent("pipeline"))).toBe(false);
  });
  it("answers questions with key results and searches everything otherwise", () => {
    expect(askAnswer(items, askIntent("what is off track"), "p1").map((x) => x.id)).toEqual(["k1"]);
    expect(askAnswer(items, askIntent("my key results at risk"), "p1")).toEqual([]);
    expect(askAnswer(items, askIntent("no check-in yet"), "p1").map((x) => x.id)).toEqual(["k2"]);
    expect(askAnswer(items, askIntent("dach"), "p1").map((x) => x.id)).toEqual(["o1"]);
    expect(askAnswer(items, askIntent("paul"), "p1").map((x) => x.kind)).toEqual(["person"]);
    expect(askAnswer(items, askIntent(""), "p1")).toEqual([]);
  });
});

describe("priorities (F8)", () => {
  const items = [
    { kind: "priority" as const, id: "p1", label: "Grow in the DACH region", href: "x" },
    { kind: "priority" as const, id: "p2", label: "Operational excellence", href: "x" },
    { kind: "obj" as const, id: "o1", label: "Grow revenue", href: "x" },
  ];
  it("lists every strategic priority, or the ones matching the other words", () => {
    expect(askIntent("strategic priorities").priorities).toBe(true);
    expect(askAnswer(items, askIntent("priorities"), "me").map((x) => x.id)).toEqual(["p1", "p2"]);
    expect(askAnswer(items, askIntent("priority grow"), "me").map((x) => x.id)).toEqual(["p1"]);
  });
});
