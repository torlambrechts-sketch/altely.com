import { describe, it, expect } from "vitest";
import { healthStatus, thresholdError, healthTrend, redForTwoWeeks, canCheckInHealth } from "./health";

const uptime = { better: "above" as const, green: 99.9, red: 99.5 };
const fp = { better: "below" as const, green: 10, red: 20 };
describe("health metrics", () => {
  it("reads green, amber and red in the metric's direction", () => {
    expect(healthStatus(uptime, 99.95)).toBe("green");
    expect(healthStatus(uptime, 99.7)).toBe("amber");
    expect(healthStatus(uptime, 99.5)).toBe("red");
    expect(healthStatus(fp, 8)).toBe("green");
    expect(healthStatus(fp, 25)).toBe("red");
    expect(thresholdError(uptime)).toBeNull();
    expect(thresholdError({ ...fp, green: 30 })).toBe("health.err.thresholds");
  });
  it("trends and flags two red weeks", () => {
    expect(healthTrend(fp, [12, 15, 22])).toBe("worse");
    expect(healthTrend(uptime, [99.6, 99.9])).toBe("better");
    expect(redForTwoWeeks(["amber", "red", "red"])).toBe(true);
    expect(redForTwoWeeks(["red", "amber"])).toBe(false);
  });
  it("lets the owner and leads check in", () => {
    const units = [{ id: "u1", parentId: null }, { id: "u3", parentId: "u1" }];
    expect(canCheckInHealth({ personId: "o", isAdmin: false, leadOf: [] }, { ownerId: "o", unitId: "u3" }, units)).toBe(true);
    expect(canCheckInHealth({ personId: "x", isAdmin: false, leadOf: [] }, { ownerId: "o", unitId: "u3" }, units)).toBe(false);
  });
});
