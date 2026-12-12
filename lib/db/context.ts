import "server-only";
import { applyTerms } from "@/lib/domain/terms";
import { cache } from "react";
import { AsyncLocalStorage } from "node:async_hooks";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { and, eq, or, asc, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { orgs, people, roles, members, units } from "@/db/schema";
import { UI } from "@/lib/strings";
import type { Actor } from "@/lib/domain/permissions";
import { currentUser } from "./auth";
import { rulesOf } from "@/lib/domain/orgRules";
import { accessEnded } from "@/lib/domain/permissions";

export const PERSON_COOKIE = "bt_person";

export type EventSource = "web" | "slack" | "api" | "ai" | "sync" | "correction" | "job" | "undo";
export type Ctx = { org: typeof orgs.$inferSelect; me: typeof people.$inferSelect; actor: Actor; t: Record<string, string>; /** Where writes come from (F14 History); web when unset. */ source?: EventSource };

const apiStore = new AsyncLocalStorage<Ctx>();
/** Run server actions as an API key's person (write API, F15): getCtx returns this context instead of reading cookies. */
export const asApiPerson = <T>(ctx: Ctx, fn: () => Promise<T>) => apiStore.run(ctx, fn);

/**
 * Request context: org from the URL slug and the signed-in person.
 * Private orgs: the session user's person in that org (otherwise sign in). Demo org: open to all; the person comes from the demo switcher cookie.
 */
export const getCtx = cache(async (slug: string): Promise<Ctx> => {
  // The public API (F15) runs the same actions as the API key's person.
  const api = apiStore.getStore();
  if (api) { if (api.org.slug !== slug) notFound(); return api; }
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
  // F13: access that ended (e.g. a board member's) opens nothing in the org.
  if (accessEnded(pick.p.accessUntil, new Date().toISOString().slice(0, 10), !!pick.admin)) redirect(`/access-ended?org=${encodeURIComponent(slug)}&until=${pick.p.accessUntil}`);
  return buildCtx(org, pick);
});

type Pick = { p: typeof people.$inferSelect; admin: boolean | null; perms: { okrs?: string } | null };
async function buildCtx(org: typeof orgs.$inferSelect, pick: Pick): Promise<Ctx> {
  const lead = await db.select({ unitId: members.unitId }).from(members)
    .where(and(eq(members.orgId, org.id), eq(members.personId, pick.p.id), or(eq(members.role, "leader"), eq(members.role, "admin"))));
  // The unit's Lead (units.lead_id) leads it too, as well as members with a leader role.
  const ledUnits = await db.select({ unitId: units.id }).from(units).where(and(eq(units.orgId, org.id), eq(units.leadId, pick.p.id)));
  const memberOf = await db.select({ unitId: members.unitId }).from(members).where(and(eq(members.orgId, org.id), eq(members.personId, pick.p.id)));
  const t = applyTerms(await getStrings(), org.settings?.terms);
  const leadOf = [...new Set([...lead, ...ledUnits].map((l) => l.unitId))];
  // F13 "CEO / strategy lead": the lead of the top unit (the same person approval routes to as "the CEO").
  const roots = (await db.select({ id: units.id }).from(units).where(and(eq(units.orgId, org.id), isNull(units.parentId)))).map((u) => u.id);
  const ceo = leadOf.some((id) => roots.includes(id)) && pick.perms?.okrs !== "company" && pick.perms?.okrs !== "comment";
  return { org, me: pick.p, actor: { personId: pick.p.id, isAdmin: !!pick.admin, ceo, leadOf, viewer: !pick.admin && pick.perms?.okrs === "company", commenter: !pick.admin && pick.perms?.okrs === "comment", memberOf: [...new Set([...memberOf, ...ledUnits].map((l) => l.unitId))], membersCreate: rulesOf(org.settings).membersCreate }, t };
}

/** Context for one person of an org without a browser session (public API keys). */
export async function ctxForPerson(orgId: string, personId: string, source?: EventSource): Promise<Ctx | null> {
  const org = await db.query.orgs.findFirst({ where: eq(orgs.id, orgId) });
  const [pick] = await db.select({ p: people, admin: roles.isAdmin, perms: roles.permissions }).from(people)
    .leftJoin(roles, eq(roles.id, people.roleId)).where(and(eq(people.orgId, orgId), eq(people.id, personId)));
  if (pick && accessEnded(pick.p.accessUntil, new Date().toISOString().slice(0, 10), !!pick.admin)) return null;
  return org && pick ? { ...(await buildCtx(org, pick as Pick)), ...(source ? { source } : {}) } : null;
}

/** UI text (lib/strings.ts). Kept async so callers do not change if orgs ever get their own wording. */
export const getStrings = async (): Promise<Record<string, string>> => UI;
