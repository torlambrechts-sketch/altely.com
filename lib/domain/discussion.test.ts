import { describe, it, expect } from "vitest";
import { mentions, threads, reactionCounts, canKudos } from "./discussion";

const at = (n: number) => new Date(n * 1000);
describe("discussion", () => {
  it("finds mentioned people by name", () => {
    const ps = [{ id: "p", name: "Paul W." }, { id: "e", name: "Emma B." }];
    expect(mentions("Thanks @Paul W. and @emma b.!", ps)).toEqual(["p", "e"]);
    expect(mentions("no one here", ps)).toEqual([]);
  });
  it("builds threads with replies and leaves reactions out", () => {
    const cs = [
      { id: "b", parentId: null, kind: "comment" as const, createdAt: at(2), resolvedAt: null },
      { id: "a", parentId: null, kind: "kudos" as const, createdAt: at(1), resolvedAt: null },
      { id: "r", parentId: "b", kind: "comment" as const, createdAt: at(3), resolvedAt: null },
      { id: "x", parentId: null, kind: "reaction" as const, createdAt: at(4), resolvedAt: null },
    ];
    expect(threads(cs).map((t) => [t.id, t.replies.map((r) => r.id)])).toEqual([["a", []], ["b", ["r"]]]);
  });
  it("counts reactions", () => {
    const m = reactionCounts([{ kind: "reaction", body: "👍", authorId: "me" }, { kind: "reaction", body: "👍", authorId: "x" }, { kind: "comment", body: "hi", authorId: "x" }], "me");
    expect(m.get("👍")).toEqual({ n: 2, mine: true });
  });
  it("gives kudos only to done key results", () => {
    expect([canKudos(100), canKudos(99)]).toEqual([true, false]);
  });
});
