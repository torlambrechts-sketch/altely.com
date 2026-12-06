import { eq, isNull } from "drizzle-orm";
import { db, client } from "../client";
import { orgs, roles, people, units, members, navItems, uiStrings, foundations, foundationItems, foundationVersions, pillars, objectives, keyResults, initiatives, planVersions, checkIns, kpis } from "../schema";
import { takePlanSnapshot } from "../snapshot";
import strategy from "./demo-strategy.json" with { type: "json" };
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
  await seedStrategy(orgId, personIds, unitIds);
  console.log("demo org", DEMO_ORG.slug, orgId);
}

async function seedStrategy(orgId: string, person: Record<string, string>, unit: Record<string, string>) {
  const P = (k: string | null | undefined) => (k ? person[k] ?? null : null);
  const f = strategy.foundation;
  const [fnd] = await db.insert(foundations).values({
    orgId, title: f.title, purpose: f.purpose, vision: f.vision, mission: f.mission, status: "approved",
    version: f.version, approverId: P(f.approver), approvedAt: new Date(f.approvedAt),
  }).returning();
  const sorts: Record<string, number> = {};
  await db.insert(foundationItems).values(strategy.items.map((i) => ({
    orgId, foundationId: fnd!.id, section: i.section as never, key: i.key, text: ("text" in i ? i.text : "") ?? "", value: ("value" in i ? i.value : "") ?? "",
    extra: ("extra" in i ? i.extra : {}) as never, sort: (sorts[i.section] = (sorts[i.section] ?? -1) + 1),
  })));

  const pil: Record<string, string> = {};
  for (const [n, p] of strategy.pillars.entries()) {
    const [row] = await db.insert(pillars).values({ orgId, name: p.name, description: p.description, ownerId: P(p.owner), sort: n }).returning();
    pil[p.key] = row!.id;
  }
  const obj: Record<string, string> = {};
  for (const [n, o] of strategy.objectives.entries()) {
    const [row] = await db.insert(objectives).values({
      orgId, name: o.name, ownerId: P(o.owner), pillarId: o.pillar ? pil[o.pillar]! : null, unitId: o.unit ? unit[o.unit]! : null,
      supportsId: o.supports ? obj[o.supports]! : null, runTheBusiness: o.rtb, due: o.due ?? null, sort: n,
    }).returning();
    obj[o.key] = row!.id;
  }
  for (const [n, k] of strategy.keyResults.entries()) {
    await db.insert(keyResults).values({ orgId, objectiveId: obj[k.objective]!, name: k.name, ownerId: P(k.owner), baseline: k.baseline, current: k.current, target: k.target, unitLabel: k.unitLabel, status: k.status as never, checkedIn: k.checkedIn, history: k.history, sort: n });
  }
  for (const [n, i] of strategy.initiatives.entries()) {
    await db.insert(initiatives).values({ orgId, objectiveId: obj[i.objective]!, name: i.name, ownerId: P(i.owner), status: i.status as never, progress: i.progress, start: i.start ?? null, due: i.due ?? null, sort: n });
  }
  // Department foundations (inherit + extend). Finance has none yet.
  for (const d of strategy.deptFoundations) {
    const [df] = await db.insert(foundations).values({
      orgId, unitId: unit[d.unit]!, charter: d.charter, status: d.status as never, version: d.version, approverId: P(d.approver),
      approvedAt: d.status === "approved" ? new Date("2026-11-30") : null, createdBy: P(d.by),
    }).returning();
    const rows: (typeof foundationItems.$inferInsert)[] = [];
    Object.entries(d.parts).forEach(([pk, txt], n) => rows.push({ orgId, foundationId: df!.id, section: "our_part", key: strategy.pillars.find((p) => p.key === pk)!.name, text: txt, pillarId: pil[pk]!, sort: n }));
    Object.entries(d.wtp).forEach(([k, txt], n) => rows.push({ orgId, foundationId: df!.id, section: "wtp", key: k, text: txt, sort: n }));
    Object.entries(d.htw).forEach(([k, txt], n) => rows.push({ orgId, foundationId: df!.id, section: "htw", key: k, text: txt, sort: n }));
    d.guardrails.forEach(([k, v], n) => rows.push({ orgId, foundationId: df!.id, section: "guardrail", key: k!, value: v!, sort: n }));
    if (rows.length) await db.insert(foundationItems).values(rows);
    const snapshot = await deptSnapshot(df!.id, unit[d.unit]!);
    if (d.status === "approved") {
      await db.insert(foundationVersions).values({ orgId, foundationId: df!.id, version: d.version, snapshot, submittedBy: P(d.by), approvedBy: P(d.approver), approvedAt: new Date("2026-11-30") });
    }
    if (d.unit === strategy.deptV1.unit) {
      // The approved version 1 this draft (v2) builds on.
      const v1 = strategy.deptV1;
      const s1 = JSON.parse(JSON.stringify(snapshot));
      s1.foundation.charter = v1.charter;
      s1.items = s1.items.filter((i: { section: string }) => i.section !== "guardrail").concat(v1.guardrails.map(([k, v], n) => ({ section: "guardrail", key: k, text: "", value: v, sort: n })));
      const drop = v1.withoutObjectives.map((k) => obj[k]);
      s1.objectives = s1.objectives.filter((o: { id: string }) => !drop.includes(o.id));
      await db.insert(foundationVersions).values({ orgId, foundationId: df!.id, version: 1, snapshot: s1, submittedBy: P(d.by), approvedBy: P(d.approver), approvedAt: new Date(v1.approvedAt) });
    }
  }

  for (const k of strategy.kpis) {
    await db.insert(kpis).values({ orgId, name: k.name, unitLabel: k.unitLabel, baseline: k.baseline, value: k.value, target: k.target, direction: k.direction as never, band: k.band, objectiveId: k.objective ? obj[k.objective] ?? null : null, ownerId: P(k.owner), frequency: k.frequency, history: k.history });
  }
  const iniIds = Object.fromEntries((await db.select({ id: initiatives.id, sort: initiatives.sort }).from(initiatives)).map((r) => [strategy.initiatives[r.sort]?.key, r.id]));
  for (const c of strategy.checkIns) {
    const [type, key] = c.target.split(":");
    const targetId = type === "obj" ? obj[key!] : iniIds[key!];
    if (!targetId) continue;
    await db.insert(checkIns).values({ orgId, targetType: type === "obj" ? "objective" : "initiative", targetId, authorId: P(c.by), status: c.status as never, confidence: c.confidence ?? null, note: c.note, next: c.next, week: c.at, createdAt: new Date(c.at) });
  }

  async function deptSnapshot(foundationId: string, unitId: string) {
    const f = (await db.select().from(foundations).where(eq(foundations.id, foundationId)))[0];
    const items = await db.select().from(foundationItems).where(eq(foundationItems.foundationId, foundationId));
    const os = await db.select().from(objectives).where(eq(objectives.unitId, unitId));
    return { foundation: f, items, objectives: os };
  }

  // Live plan is version 2 (v1 archived); the foundation's approved v3 has a snapshot.
  const snap = await takePlanSnapshot(db, orgId);
  await db.insert(planVersions).values([
    { orgId, version: 1, status: "archived", snapshot: snap, publishedBy: P("TL") },
    { orgId, version: 2, status: "live", snapshot: snap, publishedBy: P("TL") },
  ]);
  await db.insert(foundationVersions).values({ orgId, foundationId: fnd!.id, version: f.version, snapshot: { foundation: fnd, items: strategy.items }, approvedBy: P(f.approver), approvedAt: new Date(f.approvedAt) });
}

await seedProduct();
await seedDemo();
client.close();
