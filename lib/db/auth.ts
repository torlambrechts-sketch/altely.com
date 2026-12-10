import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { and, asc, eq, gt } from "drizzle-orm";
import { db } from "@/db/client";
import { users, sessions, people, orgs } from "@/db/schema";
import { hashToken, newToken } from "@/lib/auth/password";

export const SESSION_COOKIE = "bt_session";
const DAYS = 30;

export async function startSession(userId: string) {
  const { token, hash } = newToken();
  const expiresAt = new Date(Date.now() + DAYS * 86_400_000);
  await db.insert(sessions).values({ userId, tokenHash: hash, expiresAt });
  (await cookies()).set(SESSION_COOKIE, token, { path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", expires: expiresAt });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  jar.delete(SESSION_COOKIE);
}

/** The signed-in user, or null. */
export const currentUser = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const [row] = await db.select({ id: users.id, email: users.email, name: users.name }).from(sessions).innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())));
  return row ?? null;
});

/** Organisations the user belongs to (first = where they land after sign-in). */
export async function userOrgs(userId: string) {
  return db.select({ slug: orgs.slug, name: orgs.name }).from(people).innerJoin(orgs, eq(orgs.id, people.orgId)).where(eq(people.userId, userId)).orderBy(asc(people.createdAt));
}

/** The user with this email, for single sign-on (only existing logins get in). */
export async function userIdByEmail(email: string) {
  const [u] = await db.select({ id: users.id }).from(users).where(eq(users.email, email.toLowerCase()));
  return u?.id ?? null;
}
