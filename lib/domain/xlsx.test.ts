import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import { xlsxRows, rowsToTsv } from "./xlsx";

describe("Excel import (F15)", () => {
  it("reads the first sheet's rows with shared strings and numbers", async () => {
    const rows = await xlsxRows(new Uint8Array(readFileSync("e2e/fixtures/okrs.xlsx")), async (d) => new Uint8Array(inflateRawSync(d)));
    expect(rows[0]).toEqual(["Team", "Objective", "Key result", "Owner", "Start", "Target", "Format"]);
    expect(rows[1]).toEqual(["Security Operations", "Harden the SOC", "Playbooks tested quarterly", "Samuel O.", "0", "12", "count"]);
    expect(rowsToTsv(rows).split("\n")[1]).toContain("Harden the SOC\tPlaybooks");
  });
});
