import { describe, it, expect } from "vitest";
import { settingsChanges } from "./diff";

describe("cycle settings history (AC46)", () => {
  it("returns one change per changed cycle setting, nested ones as dotted keys", () => {
    const before = { checkInDay: 5, timeZone: "Europe/Berlin", thresholds: { risk: 10, off: 25 }, legalName: "Northwind" };
    const after = { checkInDay: 4, timeZone: "Europe/Berlin", thresholds: { risk: 15, off: 25 }, legalName: "Northwind AS" };
    expect(settingsChanges(before, after)).toEqual([
      { field: "checkInDay", before: 5, after: 4 },
      { field: "thresholds.risk", before: 10, after: 15 },
    ]);
  });
  it("logs a setting set for the first time, and nothing when nothing changed", () => {
    expect(settingsChanges({}, { rules: { digest: true } })).toEqual([{ field: "rules.digest", before: null, after: true }]);
    expect(settingsChanges({ checkInDay: 5 }, { checkInDay: 5 })).toEqual([]);
  });
});
