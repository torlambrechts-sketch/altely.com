import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { frameworkPacks, meetingTemplates, orgs, uiStrings } from "@/db/schema";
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
  // The framework's operating rhythm: add its meeting templates the org does not have yet (by name). Nothing is removed when switching back.
  const have = new Set((await db.select({ name: meetingTemplates.name }).from(meetingTemplates).where(eq(meetingTemplates.orgId, ctx.org.id))).map((m) => m.name));
  const add = pack.rhythm.filter((m) => !have.has(m.name));
  if (add.length) await db.insert(meetingTemplates).values(add.map((m, i) => ({
    orgId: ctx.org.id, name: m.name, cadence: m.cadence, minutes: m.minutes, sort: 100 + i,
    agenda: m.agenda.map((a) => ({ title: a.title, minutes: a.minutes, kind: "review" as const, source: "" as const })),
  })));
  return pack.name;
}
