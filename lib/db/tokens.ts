import "server-only";
import { headers } from "next/headers";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { authTokens, authAttempts } from "@/db/schema";
import { newToken, hashToken } from "@/lib/auth/password";

type Kind = "invite" | "reset" | "verify";
const TTL_HOURS: Record<Kind, number> = { invite: 24 * 7, reset: 1, verify: 24 * 7 };

/** Issue a one-time link token; returns the raw token (only its hash is stored). Older unused tokens of the same kind for the same email/person are retired. */
export async function issueToken(kind: Kind, t: { email: string; userId?: string | null; personId?: string | null }) {
  await db.update(authTokens).set({ usedAt: new Date() }).where(and(eq(authTokens.kind, kind), eq(authTokens.email, t.email), isNull(authTokens.usedAt), t.personId ? eq(authTokens.personId, t.personId) : sql`1=1`));
  const { token, hash } = newToken();
  await db.insert(authTokens).values({ kind, tokenHash: hash, email: t.email, userId: t.userId ?? null, personId: t.personId ?? null, expiresAt: new Date(Date.now() + TTL_HOURS[kind] * 3_600_000) });
  return token;
}

/** A valid (unused, unexpired) token row, or null. */
export async function findToken(kind: Kind, token: string) {
  const [row] = await db.select().from(authTokens).where(and(eq(authTokens.kind, kind), eq(authTokens.tokenHash, hashToken(token)), isNull(authTokens.usedAt), gt(authTokens.expiresAt, new Date())));
  return row ?? null;
}
export async function markTokenUsed(id: string) {
  await db.update(authTokens).set({ usedAt: new Date() }).where(eq(authTokens.id, id));
}

/** Absolute base URL for links in emails (APP_URL, or the current request's host). */
export async function appUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
}

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? "").split(",")[0]!.trim();
}

const LIMITS = { sign_in: { email: 10, ip: 50, minutes: 15 }, reset: { email: 5, ip: 20, minutes: 60 } };

/** True when there have been too many failed attempts for this email or IP recently. */
export async function rateLimited(kind: "sign_in" | "reset", email: string, ip: string) {
  const l = LIMITS[kind];
  const since = new Date(Date.now() - l.minutes * 60_000);
  const count = async (cond: ReturnType<typeof eq>) => (await db.select({ n: sql<number>`count(*)` }).from(authAttempts).where(and(eq(authAttempts.kind, kind), eq(authAttempts.ok, false), gt(authAttempts.at, since), cond)))[0]?.n ?? 0;
  return (await count(eq(authAttempts.email, email))) >= l.email || (!!ip && (await count(eq(authAttempts.ip, ip))) >= l.ip);
}
export async function recordAttempt(kind: "sign_in" | "reset", email: string, ip: string, ok: boolean) {
  await db.insert(authAttempts).values({ kind, email, ip, ok });
}
