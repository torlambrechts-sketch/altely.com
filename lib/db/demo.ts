import "server-only";
import { seedDemo } from "@/db/seed/demo-seed";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { orgs } from "@/db/schema";

/** Rebuild the Northwind demo (weekly job): its check-ins then end in the current week. */
export const reseedDemo = () => seedDemo();

/** Whether a slug is the open demo organisation (the access-ended page offers to go back to its default person). */
export async function isDemoSlug(slug: string): Promise<boolean> {
  if (!slug) return false;
  const [o] = await db.select({ d: orgs.isDemo }).from(orgs).where(eq(orgs.slug, slug));
  return !!o?.d;
}
