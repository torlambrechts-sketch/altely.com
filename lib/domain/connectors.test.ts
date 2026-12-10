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
