import { describe, it, expect } from "vitest";
import { parseCsv, validateImport } from "./csvImport";

const ref = { roles: [{ id: "r1", name: "Contributor" }], units: [{ id: "u1", name: "Finance" }], emails: ["jonas@northwind.example"] };

describe("csv import", () => {
  it("parses quotes and both separators", () => {
    expect(parseCsv('name,email\n"Lee, A.",a@x.io\r\n')).toEqual([["name", "email"], ["Lee, A.", "a@x.io"]]);
    expect(parseCsv("name;email\nB;b@x.io")).toEqual([["name", "email"], ["B", "b@x.io"]]);
  });
  it("lists errors per row and keeps good rows", () => {
    const rows = parseCsv(["name,email,role,unit", "Ann,ann@x.io,Contributor,Finance", ",x@x.io,,", "Bo,not-an-email,,", "Cy,ann@x.io,,", "Di,jonas@northwind.example,,", "Ed,ed@x.io,Wizard,", "Fi,fi@x.io,,Moon"].join("\n"));
    const r = validateImport(rows, ref);
    expect(r.ok).toEqual([{ line: 2, name: "Ann", email: "ann@x.io", title: "", roleId: "r1", unitId: "u1" }]);
    expect(r.errors.map((e) => [e.line, e.code])).toEqual([[3, "missingName"], [4, "badEmail"], [5, "duplicate"], [6, "exists"], [7, "unknownRole"], [8, "unknownUnit"]]);
  });
  it("needs a header with name and email", () => {
    expect(validateImport([["a", "b"]], ref).errors[0]!.code).toBe("noHeader");
  });
});
