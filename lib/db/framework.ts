import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { frameworkPacks, orgs, uiStrings } from "@/db/schema";
import { frameworkTerms } from "@/lib/domain/map";
import type { Ctx } from "./context";

/** Set the org's framework and its level names. Returns the pack name, or null if unknown. */
export async function setFramework(ctx: Ctx, key: string): Promise<string | null> {
  const [pack] = await db.select().from(frameworkPacks).where(eq(frameworkPacks.key, key));
  if (!pack) return null;
  const terms = frameworkTerms(pack.levels);
  await db.update(orgs).set({ framework: key as never, updatedAt: new Date() }).where(eq(orgs.id, ctx.org.id));
  await db.delete(uiStrings).where(and(eq(uiStrings.orgId, ctx.org.id), inArray(uiStrings.key, Object.keys(terms))));
  await db.insert(uiStrings).values(Object.entries(terms).map(([k, text]) => ({ orgId: ctx.org.id, key: k, text })));
  return pack.name;
}
