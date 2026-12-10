import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { orgs } from "@/db/schema";

// A calendar feed link Google Calendar or Outlook can fetch without signing in: the org's id signed with UNDO_SECRET.
// It only exposes cycle dates (planning, check-in day, review, close), never OKR content.
const secret = () => process.env.UNDO_SECRET ?? process.env.TURSO_AUTH_TOKEN ?? "betelos-local-dev";
export const feedKey = (orgId: string) => createHmac("sha256", secret()).update(`calendar:${orgId}`).digest("base64url").slice(0, 32);
export function feedKeyOk(orgId: string, key: string) {
  const a = Buffer.from(feedKey(orgId)), b = Buffer.from(key);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** The org a signed feed link is for, or null. */
export async function orgForFeed(slug: string, key: string) {
  const o = await db.query.orgs.findFirst({ where: eq(orgs.slug, slug) });
  return o && feedKeyOk(o.id, key) ? o : null;
}
