import { describe, it, expect } from "vitest";
import { shareLinkActive, shareLinkError } from "./share";

describe("share links (F13)", () => {
  it("work until the end of the expiry day unless revoked", () => {
    expect(shareLinkActive({ expiresOn: "2026-12-11", revoked: false }, "2026-12-11")).toBe(true);
    expect(shareLinkActive({ expiresOn: "2026-12-10", revoked: false }, "2026-12-11")).toBe(false);
    expect(shareLinkActive({ expiresOn: "2026-12-20", revoked: true }, "2026-12-11")).toBe(false);
  });
  it("expire from tomorrow up to 90 days ahead", () => {
    expect(shareLinkError("2026-12-12", "2026-12-11")).toBeNull();
    expect(shareLinkError("2026-12-11", "2026-12-11")).toBe("shareLink.err.range");
    expect(shareLinkError("2027-06-01", "2026-12-11")).toBe("shareLink.err.range");
    expect(shareLinkError("soon", "2026-12-11")).toBe("shareLink.err.date");
  });
});
