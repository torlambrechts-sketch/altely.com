import "server-only";
import { authUrl, claimsError, ssoStart, verifyIdToken } from "@/lib/auth/oidc";

const COOKIE = "bt_sso";
const env = () => ({ issuer: process.env.OIDC_ISSUER!.replace(/\/$/, ""), clientId: process.env.OIDC_CLIENT_ID!, secret: process.env.OIDC_CLIENT_SECRET! });
const base = () => (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const redirectUri = () => `${base()}/auth/sso/callback`;

async function discovery() {
  const r = await fetch(`${env().issuer}/.well-known/openid-configuration`, { redirect: "error" });
  if (!r.ok) throw new Error("discovery");
  return (await r.json()) as { authorization_endpoint: string; token_endpoint: string; jwks_uri: string };
}

/** The provider URL to send the browser to, and the cookie value that ties the callback to this browser. */
export async function ssoBegin(next: string) {
  const d = await discovery();
  const s = ssoStart();
  return { url: authUrl(d.authorization_endpoint, { clientId: env().clientId, redirectUri: redirectUri(), ...s }), cookie: { name: COOKIE, value: JSON.stringify({ state: s.state, nonce: s.nonce, verifier: s.verifier, next }) } };
}

/** Exchange the code and return the verified email (and where to go next), or null. */
export async function ssoFinish(code: string, state: string, cookie: string | undefined) {
  if (!cookie) return null;
  const saved = JSON.parse(cookie) as { state: string; nonce: string; verifier: string; next: string };
  if (saved.state !== state) return null;
  const d = await discovery();
  const e = env();
  const tok = await fetch(d.token_endpoint, { method: "POST", redirect: "error", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirectUri(), client_id: e.clientId, client_secret: e.secret, code_verifier: saved.verifier }) });
  if (!tok.ok) return null;
  const { id_token } = (await tok.json()) as { id_token?: string };
  const jwks = (await (await fetch(d.jwks_uri, { redirect: "error" })).json()) as { keys: never[] };
  const claims = id_token ? verifyIdToken(id_token, jwks.keys) : null;
  if (!claims || claimsError(claims, { issuer: e.issuer, clientId: e.clientId, nonce: saved.nonce })) return null;
  return { email: claims.email!.toLowerCase(), next: saved.next };
}
export const SSO_COOKIE = COOKIE;
