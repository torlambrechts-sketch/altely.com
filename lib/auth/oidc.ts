// SSO (F13): sign in with an OpenID Connect provider (Google Workspace, Microsoft Entra ID, Okta…), set by OIDC_ISSUER,
// OIDC_CLIENT_ID and OIDC_CLIENT_SECRET. Authorization code flow with PKCE; the ID token's RS256 signature is checked
// against the provider's keys. Only people who already have an Altely login (invited or signed up) get in.
import { createHash, createPublicKey, randomBytes, verify, type JsonWebKey } from "node:crypto";

export const ssoEnabled = () => !!(process.env.OIDC_ISSUER && process.env.OIDC_CLIENT_ID && process.env.OIDC_CLIENT_SECRET);
const b64u = (b: Buffer) => b.toString("base64url");

/** state, nonce and the PKCE verifier/challenge for one sign-in. */
export function ssoStart() {
  const verifier = b64u(randomBytes(32));
  return { state: b64u(randomBytes(16)), nonce: b64u(randomBytes(16)), verifier, challenge: b64u(createHash("sha256").update(verifier).digest()) };
}

export function authUrl(endpoint: string, o: { clientId: string; redirectUri: string; state: string; nonce: string; challenge: string }) {
  const u = new URL(endpoint);
  for (const [k, v] of Object.entries({ response_type: "code", scope: "openid email profile", client_id: o.clientId, redirect_uri: o.redirectUri, state: o.state, nonce: o.nonce, code_challenge: o.challenge, code_challenge_method: "S256" })) u.searchParams.set(k, v);
  return u.toString();
}

export type Claims = { iss?: string; aud?: string | string[]; exp?: number; nonce?: string; email?: string; email_verified?: boolean | string; name?: string };

/** What is wrong with the ID token's claims, or null: issuer, audience, expiry (1 minute leeway), nonce and a verified email. */
export function claimsError(c: Claims, want: { issuer: string; clientId: string; nonce: string; now?: number }): string | null {
  const now = Math.floor((want.now ?? Date.now()) / 1000);
  if (c.iss?.replace(/\/$/, "") !== want.issuer.replace(/\/$/, "")) return "issuer";
  if (!(Array.isArray(c.aud) ? c.aud.includes(want.clientId) : c.aud === want.clientId)) return "audience";
  if (!c.exp || c.exp + 60 < now) return "expired";
  if (c.nonce !== want.nonce) return "nonce";
  if (!c.email || (c.email_verified !== undefined && c.email_verified !== true && c.email_verified !== "true")) return "email";
  return null;
}

/** Decode a JWT and check its RS256 signature with the provider's JWKS. Returns the claims, or null. */
export function verifyIdToken(jwt: string, keys: (JsonWebKey & { kid?: string })[]): Claims | null {
  const [h, p, s] = jwt.split(".");
  if (!h || !p || !s) return null;
  const head = JSON.parse(Buffer.from(h, "base64url").toString()) as { alg?: string; kid?: string };
  if (head.alg !== "RS256") return null;
  const jwk = keys.find((k) => !head.kid || k.kid === head.kid);
  if (!jwk) return null;
  const ok = verify("RSA-SHA256", Buffer.from(`${h}.${p}`), createPublicKey({ key: jwk, format: "jwk" }), Buffer.from(s, "base64url"));
  return ok ? (JSON.parse(Buffer.from(p, "base64url").toString()) as Claims) : null;
}
