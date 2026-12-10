import { describe, it, expect } from "vitest";
import { TEMPLATES, findTemplates, templateKrs } from "./templates";
import { targetError } from "./okrEdit";

describe("OKR library", () => {
  it("has 3–4 valid key results per template", () => {
    for (const t of TEMPLATES) {
      expect(t.krs.length).toBeGreaterThanOrEqual(3);
      expect(t.krs.length).toBeLessThanOrEqual(4);
      for (const k of templateKrs(t)) expect(targetError(k.direction, k.startValue, k.target)).toBeNull();
    }
  });
  it("filters by function, priority type and text", () => {
    expect(findTemplates({ fn: "sales" }).map((t) => t.id)).toEqual(["sales-pipeline", "sales-new-market"]);
    expect(findTemplates({ priority: "certification" })[0]!.id).toBe("ops-iso");
    expect(findTemplates({ text: "uptime" })[0]!.id).toBe("eng-reliability");
  });
});
