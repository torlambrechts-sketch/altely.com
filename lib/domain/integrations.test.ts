import { describe, it, expect } from "vitest";
import { webhookError, wants, eventText, webhookBody } from "./integrations";

const st = (s: string) => ({ on_track: "On track", at_risk: "At risk", off_track: "Off track" }[s] ?? s);

describe("integrations", () => {
  it("accepts only https, public, and the right host for Slack and Teams", () => {
    expect(webhookError("slack", "https://hooks.slack.com/services/T/B/x")).toBeNull();
    expect(webhookError("slack", "https://example.com/x")).toBe("integrations.err.slack");
    expect(webhookError("teams", "https://acme.webhook.office.com/webhookb2/x")).toBeNull();
    expect(webhookError("generic", "http://example.com")).toBe("integrations.err.https");
    expect(webhookError("generic", "https://192.168.1.4/hook")).toBe("integrations.err.url");
    expect(webhookError("generic", "not a url")).toBe("integrations.err.url");
  });
  it("filters events and writes plain messages", () => {
    expect(wants([], "checkin.created")).toBe(true);
    expect(wants(["status.worsened"], "checkin.created")).toBe(false);
    const d = { keyResult: { title: "Partner pipeline" }, from: "on_track", to: "at_risk", by: "Emma B.", note: "Two deals slipped" };
    expect(eventText("status.worsened", d, st)).toBe("⚠️ Partner pipeline: On track → At risk (Emma B.) · “Two deals slipped”");
    expect(eventText("checkin.created", { keyResult: { title: "K" }, value: 5, status: "on_track", by: "A" }, st)).toBe("A checked in on K: 5 · On track");
    expect(webhookBody("slack", "x", d, "hi", "t")).toEqual({ text: "hi" });
    expect(webhookBody("generic", "x", d, "hi", "t")).toEqual({ event: "x", at: "t", data: d });
  });
});
