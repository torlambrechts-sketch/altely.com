import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword, newToken, hashToken, safeNext, slugify } from "./password";

describe("auth helpers", () => {
  it("hashes and verifies passwords", async () => {
    const h = await hashPassword("correct horse battery");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("correct horse battery", h)).toBe(true);
    expect(await verifyPassword("wrong", h)).toBe(false);
  });
  it("stores only a hash of the session token", () => {
    const { token, hash } = newToken();
    expect(hash).toBe(hashToken(token));
    expect(hash).not.toBe(token);
  });
  it("only allows in-app redirects", () => {
    expect(safeNext("/acme/home")).toBe("/acme/home");
    expect(safeNext("//evil.example")).toBeNull();
    expect(safeNext("https://evil.example")).toBeNull();
  });
  it("makes slugs", () => {
    expect(slugify("Nordlys Energi AS")).toBe("nordlys-energi-as");
    expect(slugify("Ørsted & Co")).toBe("orsted-co");
  });
});
