import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { and, eq, isNull, or, asc } from "drizzle-orm";
import { db } from "@/db/client";
import { orgs, people, roles, members, uiStrings } from "@/db/schema";
import type { Actor } from "@/lib/domain/permissions";

export const PERSON_COOKIE = "bt_person";

export type Ctx = { org: typeof orgs.$inferSelect; me: typeof people.$inferSelect; actor: Actor; t: Record<string, string> };

/** Request context: org from the URL slug, signed-in person from the cookie (demo: defaults to the first admin). */
export const getCtx = cache(async (slug: string): Promise<Ctx> => {
  const org = await db.query.orgs.findFirst({ where: eq(orgs.slug, slug) });
  if (!org) notFound();
  const jar = await cookies();
  const wanted = jar.get(PERSON_COOKIE)?.value;
  const all = await db.select({ p: people, admin: roles.isAdmin }).from(people)
    .leftJoin(roles, eq(roles.id, people.roleId)).where(eq(people.orgId, org.id)).orderBy(asc(people.createdAt));
  const pick = all.find((r) => r.p.id === wanted) ?? all.find((r) => r.admin) ?? all[0];
  if (!pick) notFound();
  const lead = await db.select({ unitId: members.unitId }).from(members)
    .where(and(eq(members.orgId, org.id), eq(members.personId, pick.p.id), or(eq(members.role, "leader"), eq(members.role, "admin"))));
  const t = await getStrings(org.id);
  return { org, me: pick.p, actor: { personId: pick.p.id, isAdmin: !!pick.admin, leadOf: lead.map((l) => l.unitId) }, t };
});

/** UI text: product defaults overridden by the org's own rows. */
export const getStrings = cache(async (orgId: string) => {
  const rows = await db.select().from(uiStrings).where(or(isNull(uiStrings.orgId), eq(uiStrings.orgId, orgId)));
  const out: Record<string, string> = {};
  for (const r of rows.filter((r) => !r.orgId)) out[r.key] = r.text;
  for (const r of rows.filter((r) => r.orgId)) out[r.key] = r.text;
  return out;
});
