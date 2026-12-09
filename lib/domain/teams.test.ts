import { describe, it, expect } from "vitest";
import { roster } from "./teams";

describe("team roster", () => {
  it("lead first, then members, then contributors who are not members, with counts and other units", () => {
    const krs = [{ ownerId: "PW", contributorIds: ["EB"] }, { ownerId: "EB", contributorIds: ["PW"] }, { ownerId: "KN", contributorIds: ["HS"] }];
    const m = new Map([["PW", ["de", "sales"]], ["HS", ["fin"]], ["EB", ["de"]], ["KN", ["de", "desk"]]]);
    const r = roster({ id: "de", leadId: "PW" }, ["PW", "EB", "KN"], krs, m);
    expect(r.map((x) => [x.personId, x.role, x.owns, x.with])).toEqual([["PW", "lead", 1, 1], ["EB", "member", 1, 1], ["KN", "member", 1, 0], ["HS", "contributor", 0, 1]]);
    expect(r.find((x) => x.personId === "HS")!.alsoIn).toEqual(["fin"]);
    expect(r[0]!.alsoIn).toEqual(["sales"]);
  });
  it("a lead who is not a member still leads; an empty unit has no one", () => {
    expect(roster({ id: "u", leadId: "X" }, [], [], new Map())[0]).toMatchObject({ personId: "X", role: "lead" });
    expect(roster({ id: "u", leadId: null }, [], [], new Map())).toEqual([]);
  });
});
