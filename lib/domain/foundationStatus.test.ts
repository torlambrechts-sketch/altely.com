import { describe, expect, it } from "vitest";
import { wtpStatus, htwStatus, guardStatus, timeUsed, andList, lowerFirst, type LinkedKr } from "./foundationStatus";

const kr = (id: string, status: LinkedKr["status"], current = 0): LinkedKr => ({ id, name: id, status, current, target: 10, unitLabel: "" });
const KRS = [kr("k1", "off_track"), kr("k5", "on_track"), kr("k6", "on_track"), kr("k9", "at_risk"), kr("k11", "at_risk", 29.4), kr("k12", "on_track", 11)];

describe("foundation statuses", () => {
  it("where to play follows the linked key result; exclusions are respected", () => {
    expect(wtpStatus({ krIds: ["k1"] }, KRS).status).toBe("off_track");
    expect(wtpStatus({ exclude: true }, KRS).status).toBe("respected");
    expect(wtpStatus({ ambition: "Customers" }, KRS).status).toBe("on_track");
    expect(wtpStatus({}, KRS).status).toBe("no_link");
  });
  it("how we win is proven when every linked key result is on track", () => {
    expect(htwStatus({ krIds: ["k5", "k6"] }, KRS).status).toBe("proven");
    expect(htwStatus({ krIds: ["k5", "k9"] }, KRS).status).toBe("partly");
    expect(htwStatus({ krIds: ["k9"] }, KRS).status).toBe("not_proven");
  });
  it("guardrails compare the current value with the limit", () => {
    expect(guardStatus({ krIds: ["k11"], limit: 28, limitDir: "min" }, KRS).status).toBe("within");
    expect(guardStatus({ krIds: ["k12"], limit: 10, limitDir: "max" }, KRS).status).toBe("breached");
    expect(guardStatus({}, KRS).status).toBe("no_data");
  });
  it("time used, lists and casing", () => {
    expect(timeUsed("Jan 2026 – Dec 2026", "2026-12-06")).toBe(93);
    expect(andList(["a", "b", "c"], "and")).toBe("a, b and c");
    expect([lowerFirst("Companies"), lowerFirst("EBITDA margin")]).toEqual(["companies", "EBITDA margin"]);
  });
});
