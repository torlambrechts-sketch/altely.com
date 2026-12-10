import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { and, eq, or, asc } from "drizzle-orm";
import { db } from "@/db/client";
import { orgs, people, roles, members, units } from "@/db/schema";
import { UI } from "@/lib/strings";
import type { Actor } from "@/lib/domain/permissions";
import { currentUser } from "./auth";

export const PERSON_COOKIE = "bt_person";

export type Ctx = { org: typeof orgs.$inferSelect; me: typeof people.$inferSelect; actor: Actor; t: Record<string, string> };

/**
 * Request context: org from the URL slug and the signed-in person.
 * Private orgs: the session user's person in that org (otherwise sign in). Demo org: open to all; the person comes from the demo switcher cookie.
 */
export const getCtx = cache(async (slug: string): Promise<Ctx> => {
  const org = await db.query.orgs.findFirst({ where: eq(orgs.slug, slug) });
  if (!org) notFound();
  const all = await db.select({ p: people, admin: roles.isAdmin, perms: roles.permissions }).from(people)
    .leftJoin(roles, eq(roles.id, people.roleId)).where(eq(people.orgId, org.id)).orderBy(asc(people.createdAt));
  let pick: (typeof all)[number] | undefined;
  if (org.isDemo) {
    const wanted = (await cookies()).get(PERSON_COOKIE)?.value;
    pick = all.find((r) => r.p.id === wanted) ?? all.find((r) => r.admin) ?? all[0];
  } else {
    const user = await currentUser();
    if (!user) redirect(`/sign-in?next=/${slug}/home`);
    pick = all.find((r) => r.p.userId === user.id);
  }
  if (!pick) notFound();
  const lead = await db.select({ unitId: members.unitId }).from(members)
    .where(and(eq(members.orgId, org.id), eq(members.personId, pick.p.id), or(eq(members.role, "leader"), eq(members.role, "admin"))));
  // The unit's Lead (units.lead_id) leads it too, as well as members with a leader role.
  const ledUnits = await db.select({ unitId: units.id }).from(units).where(and(eq(units.orgId, org.id), eq(units.leadId, pick.p.id)));
  const t = await getStrings();
  return { org, me: pick.p, actor: { personId: pick.p.id, isAdmin: !!pick.admin, leadOf: [...new Set([...lead, ...ledUnits].map((l) => l.unitId))], viewer: !pick.admin && pick.perms?.okrs === "company" }, t };
});

/** UI text (lib/strings.ts). Kept async so callers do not change if orgs ever get their own wording. */
export const getStrings = async (): Promise<Record<string, string>> => UI;
