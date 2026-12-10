import { describe, it, expect } from "vitest";
import { generateKeyPairSync, sign } from "node:crypto";
import { authUrl, claimsError, ssoStart, verifyIdToken } from "./oidc";

describe("SSO with OpenID Connect (F13)", () => {
  it("builds the authorization URL with PKCE", () => {
    const s = ssoStart();
    const u = new URL(authUrl("https://idp.example.com/authorize", { clientId: "c", redirectUri: "https://app/auth/sso/callback", ...s }));
    expect(u.searchParams.get("code_challenge_method")).toBe("S256");
    expect(u.searchParams.get("state")).toBe(s.state);
    expect(u.searchParams.get("scope")).toBe("openid email profile");
  });
  it("checks the claims", () => {
    const ok = { iss: "https://idp.example.com/", aud: "c", exp: 2_000_000_000, nonce: "n", email: "a@b.no", email_verified: true };
    const want = { issuer: "https://idp.example.com", clientId: "c", nonce: "n", now: 1_900_000_000_000 };
    expect(claimsError(ok, want)).toBeNull();
    expect(claimsError({ ...ok, aud: "x" }, want)).toBe("audience");
    expect(claimsError({ ...ok, nonce: "m" }, want)).toBe("nonce");
    expect(claimsError({ ...ok, exp: 1 }, want)).toBe("expired");
    expect(claimsError({ ...ok, email_verified: false }, want)).toBe("email");
  });
  it("verifies an RS256 ID token against the JWKS", () => {
    const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1" };
    const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const body = `${enc({ alg: "RS256", kid: "k1" })}.${enc({ email: "a@b.no" })}`;
    const jwt = `${body}.${sign("RSA-SHA256", Buffer.from(body), privateKey).toString("base64url")}`;
    expect(verifyIdToken(jwt, [jwk])?.email).toBe("a@b.no");
    expect(verifyIdToken(`${body}.${"x".repeat(20)}`, [jwk])).toBeNull();
  });
});
