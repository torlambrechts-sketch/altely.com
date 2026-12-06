import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Undo tokens travel through the browser, so they are signed: a forged token could otherwise skip permission checks.
const secret = () => process.env.UNDO_SECRET ?? process.env.TURSO_AUTH_TOKEN ?? "betelos-local-dev";
const mac = (body: string) => createHmac("sha256", secret()).update(body).digest("base64url");

export function signUndo(payload: unknown): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${mac(body)}`;
}

/** The payload, or null if the token was not issued by this server. */
export function readUndo(token: string): Record<string, unknown> | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const want = Buffer.from(mac(body)), got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try { return JSON.parse(Buffer.from(body, "base64url").toString()); } catch { return null; }
}
