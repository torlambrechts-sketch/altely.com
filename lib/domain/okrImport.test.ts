import { describe, it, expect } from "vitest";
import { parseCsv } from "./csvImport";
import { guessMapping, validateOkrImport, groupImport } from "./okrImport";

const ref = { units: [{ id: "u1", name: "Finance" }], people: [{ id: "p1", name: "Ann Lee", email: "ann@x.io" }] };

describe("okr import", () => {
  it("guesses the mapping from common headers", () => {
    expect(guessMapping(["Goal", "Key result", "Unit", "Owner email", "Baseline", "Target", "Type"])).toEqual({ objective: 0, keyResult: 1, team: 2, owner: 3, start: 4, target: 5, format: 6 });
    expect(guessMapping(["Something"]).objective).toBe(-1);
  });
  it("lists 3 bad rows with their error and keeps the rest (AC17)", () => {
    const rows = parseCsv(["objective,key result,team,owner,start,target,format",
      "Grow,Revenue,Finance,ann@x.io,10,20,currency",
      "Grow,Margin,Finance,Ann Lee,30,35,%",
      ",Orphan,Finance,,0,1,",
      "Grow,Bad,Moon,,0,1,",
      "Grow,Same,Finance,,5,5,"].join("\n"));
    const r = validateOkrImport(rows, guessMapping(rows[0]!), ref);
    expect(r.ok.map((x) => [x.line, x.format, x.ownerId])).toEqual([[2, "currency", "p1"], [3, "percent", "p1"]]);
    expect(r.errors.map((e) => [e.line, e.code])).toEqual([[4, "noObjective"], [5, "unknownTeam"], [6, "sameValues"]]);
    const g = groupImport(r.ok);
    expect(g).toHaveLength(1);
    expect(g[0]!.krs.map((k) => k.keyResult)).toEqual(["Revenue", "Margin"]);
  });
  it("checks owners, numbers and formats", () => {
    const rows = parseCsv(["objective,key result,team,owner,start,target,format", "A,K,Finance,Bob,0,1,", "A,K,Finance,,x,1,", "A,K,Finance,,0,,", "A,K,Finance,,0,1,parsecs", "A,,Finance,,,,"].join("\n"));
    const r = validateOkrImport(rows, guessMapping(rows[0]!), ref);
    expect(r.errors.map((e) => e.code)).toEqual(["unknownOwner", "badNumber", "noTarget", "badFormat"]);
    expect(groupImport(r.ok)[0]!.krs).toEqual([]);
  });
});
