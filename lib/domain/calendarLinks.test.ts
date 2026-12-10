import { describe, it, expect } from "vitest";
import { subscribeLinks } from "./calendarLinks";

describe("subscribe links", () => {
  it("builds Google, Outlook and webcal links from the feed URL", () => {
    const l = subscribeLinks("https://altely.app/acme/calendar.ics?key=abc", "Acme OKRs");
    expect(l.webcal).toBe("webcal://altely.app/acme/calendar.ics?key=abc");
    expect(l.google).toBe("https://calendar.google.com/calendar/render?cid=webcal%3A%2F%2Faltely.app%2Facme%2Fcalendar.ics%3Fkey%3Dabc");
    expect(l.outlook).toContain("addfromweb?url=https%3A%2F%2Faltely.app%2Facme%2Fcalendar.ics%3Fkey%3Dabc&name=Acme%20OKRs");
  });
});
