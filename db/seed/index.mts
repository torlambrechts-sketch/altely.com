import { eq, isNull } from "drizzle-orm";
import { db, client } from "../client";
import { orgs, roles, people, units, members, navItems, uiStrings } from "../schema";
import { NAV, UI, type NavSeed } from "./product";
import { DEMO_ORG, DEMO_ROLES, DEMO_PEOPLE, DEMO_UNITS, DEMO_HOME_UNIT } from "./demo";

const DAY = 86_400_000;

async function seedProduct() {
  await db.delete(navItems).where(isNull(navItems.orgId));
  await db.delete(uiStrings).where(isNull(uiStrings.orgId));
  const insert = async (items: NavSeed[], parentId: string | null) => {
    for (const [i, n] of items.entries()) {
      const [row] = await db.insert(navItems).values({
        parentId, kind: n.kind, key: n.key, label: n.label, route: n.route ?? null,
        icon: n.icon ?? null, help: n.help ?? null, badge: n.badge ?? null, sort: i,
      }).returning({ id: navItems.id });
      if (n.children && row) await insert(n.children, row.id);
    }
  };
  await insert(NAV, null);
  await db.insert(uiStrings).values(Object.entries(UI).map(([key, text]) => ({ key, text })));
}

async function seedDemo() {
  await db.delete(orgs).where(eq(orgs.slug, DEMO_ORG.slug));
  const [org] = await db.insert(orgs).values({ ...DEMO_ORG, isDemo: true }).returning();
  if (!org) throw new Error("org insert failed");
  const orgId = org.id;

  const roleIds: Record<string, string> = {};
  for (const [i, r] of DEMO_ROLES.entries()) {
    const [row] = await db.insert(roles).values({ orgId, name: r.name, description: r.description, scope: r.scope, isAdmin: r.isAdmin ?? false, isSystem: true, sort: i }).returning();
    roleIds[r.key] = row!.id;
  }

  const personIds: Record<string, string> = {};
  for (const [key, name, title, color, role, days, status] of DEMO_PEOPLE) {
    const first = name.split(" ")[0]!.toLowerCase();
    const [row] = await db.insert(people).values({
      orgId, name, initials: key, title, color, status, roleId: roleIds[role] ?? null,
      email: `${first}@${DEMO_ORG.settings.domain}`,
      lastActiveAt: days === null ? null : new Date(Date.now() - days * DAY),
    }).returning();
    personIds[key] = row!.id;
  }

  const unitIds: Record<string, string> = {};
  for (const [i, [key, name, type, parent, lead, headcount, country]] of DEMO_UNITS.entries()) {
    const [row] = await db.insert(units).values({
      orgId, name, type, headcount, country, sort: i,
      parentId: parent ? unitIds[parent]! : null, leadId: personIds[lead]!,
    }).returning();
    unitIds[key] = row!.id;
  }

  for (const [key, , , , lead, , , mem] of DEMO_UNITS) {
    const all = new Set([...mem, ...Object.entries(DEMO_HOME_UNIT).filter(([, u]) => u === key).map(([p]) => p)]);
    for (const p of all) {
      const isAdmin = DEMO_PEOPLE.find((x) => x[0] === p)?.[4] === "admin";
      await db.insert(members).values({
        orgId, personId: personIds[p]!, unitId: unitIds[key]!,
        role: isAdmin && key === "u1" ? "admin" : p === lead ? "leader" : "member",
        isPrimary: DEMO_HOME_UNIT[p] === key,
        status: DEMO_PEOPLE.find((x) => x[0] === p)?.[6] ?? "active",
      });
    }
  }
  console.log("demo org", DEMO_ORG.slug, orgId);
}

await seedProduct();
await seedDemo();
client.close();
