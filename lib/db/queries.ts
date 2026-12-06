import "server-only";
import { cache } from "react";
import { and, asc, eq, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { db } from "@/db/client";
import { navItems, units, people, members, roles, orgs, risks, boardPacks, committees } from "@/db/schema";
import type { Ctx } from "./context";

export type NavNode = typeof navItems.$inferSelect & { children: NavNode[] };

/** Navigation tree (product default, org rows override by key). */
export const getNav = cache(async (orgId: string): Promise<NavNode[]> => {
  const rows = await db.select().from(navItems).where(or(isNull(navItems.orgId), eq(navItems.orgId, orgId))).orderBy(asc(navItems.sort));
  const byKey = new Map<string, typeof rows[number]>();
  for (const r of rows.filter((r) => !r.orgId)) byKey.set(r.key, r);
  for (const r of rows.filter((r) => r.orgId)) byKey.set(r.key, r);
  const list = [...byKey.values()];
  const build = (parentId: string | null): NavNode[] =>
    list.filter((r) => r.parentId === parentId).sort((a, b) => a.sort - b.sort).map((r) => ({ ...r, children: build(r.id) }));
  return build(null);
});

const lead = alias(people, "lead");

export const getUnits = cache(async (orgId: string) => {
  const rows = await db.select({
    id: units.id, name: units.name, type: units.type, parentId: units.parentId, sort: units.sort,
    country: units.country, headcount: units.headcount, leadId: units.leadId,
    leadName: lead.name, leadInitials: lead.initials, leadColor: lead.color, leadTitle: lead.title,
    memberCount: sql<number>`(select count(*) from ${members} m where m.unit_id = ${units.id})`,
  }).from(units).leftJoin(lead, eq(lead.id, units.leadId)).where(eq(units.orgId, orgId)).orderBy(asc(units.sort));
  return rows;
});
export type UnitRow = Awaited<ReturnType<typeof getUnits>>[number];

export const getPeople = cache(async (orgId: string) => {
  const rows = await db.select({
    id: people.id, name: people.name, initials: people.initials, title: people.title, email: people.email,
    color: people.color, status: people.status, lastActiveAt: people.lastActiveAt, roleId: people.roleId, roleName: roles.name,
    homeUnitId: sql<string | null>`(select m.unit_id from ${members} m where m.person_id = ${people.id} and m.is_primary = 1 limit 1)`,
  }).from(people).leftJoin(roles, eq(roles.id, people.roleId)).where(eq(people.orgId, orgId)).orderBy(asc(people.createdAt));
  return rows;
});
export type PersonRow = Awaited<ReturnType<typeof getPeople>>[number];

export const getRoles = cache(async (orgId: string) =>
  db.select({ id: roles.id, name: roles.name }).from(roles).where(eq(roles.orgId, orgId)).orderBy(asc(roles.sort)));

/** Members of a set of units (people in them, with unit role). */
export async function getMembers(orgId: string, unitIds: string[]) {
  if (!unitIds.length) return [];
  const rows = await db.select({ personId: members.personId, unitId: members.unitId, role: members.role })
    .from(members).where(and(eq(members.orgId, orgId), sql`${members.unitId} in ${unitIds}`));
  return rows;
}

/** Named counters for navigation badges. */
export async function getBadges(ctx: Ctx): Promise<Record<string, number>> {
  const [u, p, rs, ps, cs] = await Promise.all([getUnits(ctx.org.id), getPeople(ctx.org.id),
    db.select({ l: risks.likelihood, i: risks.impact, s: risks.status }).from(risks).where(eq(risks.orgId, ctx.org.id)),
    db.select({ s: boardPacks.status }).from(boardPacks).where(eq(boardPacks.orgId, ctx.org.id)),
    db.select({ id: committees.id }).from(committees).where(eq(committees.orgId, ctx.org.id))]);
  return {
    highRisks: rs.filter((r) => r.s === "open" && r.l * r.i >= 15).length,
    draftPacks: ps.filter((x) => x.s === "draft").length,
    committees: cs.length,
    units: u.length,
    departments: u.filter((x) => x.type === "department").length,
    teams: u.filter((x) => x.type === "team" || x.type === "company").length,
    people: p.length,
  };
}

export const listOrgs = () => db.select({ slug: orgs.slug, name: orgs.name, isDemo: orgs.isDemo }).from(orgs).orderBy(asc(orgs.name));

export async function getPrefs(ctx: Ctx): Promise<Record<string, unknown>> {
  const { userPrefs } = await import("@/db/schema");
  const rows = await db.select().from(userPrefs).where(and(eq(userPrefs.orgId, ctx.org.id), eq(userPrefs.personId, ctx.me.id)));
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}
