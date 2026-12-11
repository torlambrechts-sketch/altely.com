import { describe, it, expect } from "vitest";
import { sourceError, parseLinear, readValue, issueValue, demoNext, siteError } from "./connectors";

describe("connectors", () => {
  it("checks sources and sites", () => {
    expect(sourceError("url", "https://example.com/kpi.json", "data.total")).toBeNull();
    expect(sourceError("url", "http://example.com", "")).toBe("connectors.err.url");
    expect(sourceError("url", "https://10.0.0.1/x", "")).toBe("connectors.err.url");
    expect(sourceError("jira", "project = OPS", "done")).toBeNull();
    expect(sourceError("jira", "project = OPS", "sum")).toBe("connectors.err.measure");
    expect(sourceError("linear", "nonsense", "percent")).toBe("connectors.err.linear");
    expect(siteError("https://acme.atlassian.net")).toBeNull();
    expect(siteError("http://acme")).toBe("connectors.err.site");
  });
  it("parses Linear filters", () => {
    expect(parseLinear('team:ENG label:"Q3 goal"')).toEqual({ team: { key: { eq: "ENG" } }, labels: { name: { eq: "Q3 goal" } } });
    expect(parseLinear("hello")).toBeNull();
  });
  it("reads values from JSON and CSV", () => {
    expect(readValue('{"data":{"total":"1,250"}}', "data.total")).toBe(1250);
    expect(readValue("[3,4]", "1")).toBe(4);
    expect(readValue("week,signups,rate\n1,10,5%\n2,14,7%", "signups")).toBe(14);
    expect(readValue("week,signups\n1,10\n2,14", "")).toBe(14);
    expect(readValue("<html>", "")).toBeNull();
  });
  it("turns issues into a value; demo moves towards the target", () => {
    expect(issueValue("done", 3, 10)).toBe(3);
    expect(issueValue("percent", 3, 8)).toBe(38);
    expect(issueValue("percent", 0, 0)).toBe(0);
    expect(demoNext(50, 100)).toBe(55);
    expect(demoNext(15, 20)).toBe(16);
    expect(demoNext(1.5, 2.5)).toBe(1.6);
  });
});

import { sheetsCsvUrl, cellValue, parseHubspot, salesforceValue, sourceError as se2 } from "./connectors";
describe("Sheets, HubSpot and Salesforce sources (F15)", () => {
  it("turns a sheet link into its CSV export and reads a cell", () => {
    expect(sheetsCsvUrl("https://docs.google.com/spreadsheets/d/1AbcDEFghijKLM/edit#gid=42")).toBe("https://docs.google.com/spreadsheets/d/1AbcDEFghijKLM/export?format=csv&gid=42");
    expect(sheetsCsvUrl("https://example.com/x")).toBeNull();
    expect(cellValue('KPI,Value\nNRR,"1,234"\n', "B2")).toBe(1234);
    expect(cellValue("a,b\n", "C9")).toBeNull();
    expect(se2("sheets", "https://docs.google.com/spreadsheets/d/1AbcDEFghijKLM/edit", "B2")).toBeNull();
    expect(se2("sheets", "https://docs.google.com/spreadsheets/d/1AbcDEFghijKLM/edit", "two")).toBe("connectors.err.cell");
  });
  it("parses a HubSpot filter and reads a Salesforce aggregate", () => {
    expect(parseHubspot('dealstage:closedwon pipeline:"Partner deals"')).toEqual([{ propertyName: "dealstage", operator: "EQ", value: "closedwon" }, { propertyName: "pipeline", operator: "EQ", value: "Partner deals" }]);
    expect(se2("hubspot", "dealstage:closedwon", "sum")).toBeNull();
    expect(salesforceValue({ totalSize: 1, records: [{ attributes: {}, expr0: 125000 }] })).toBe(125000);
    expect(salesforceValue({ totalSize: 7, records: [] })).toBe(7);
    expect(se2("salesforce", "DELETE x", "")).toBe("connectors.err.soql");
  });
});

describe("isStale (F15)", () => {
  it("marks a source stale after 7 days of failed syncs", async () => {
    const { isStale } = await import("./connectors");
    const now = new Date("2026-12-11T06:00:00Z");
    expect(isStale({ lastError: "", lastOkAt: null, createdAt: "2026-01-01" }, now)).toBe(false);
    expect(isStale({ lastError: "timeout", lastOkAt: "2026-12-06T06:00:00Z", createdAt: "2026-01-01" }, now)).toBe(false);
    expect(isStale({ lastError: "timeout", lastOkAt: "2026-12-04T06:00:00Z", createdAt: "2026-01-01" }, now)).toBe(true);
    expect(isStale({ lastError: "timeout", lastOkAt: null, createdAt: "2026-12-01" }, now)).toBe(true);
  });
});
