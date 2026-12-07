import "server-only";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { planVersions, foundations, foundationItems, foundationVersions } from "@/db/schema";
import { takePlanSnapshot, type PlanSnapshot } from "@/db/snapshot";
import { rollup } from "@/lib/domain/progress";
import { countChanges } from "@/lib/domain/planVersion";
import type { Ctx } from "./context";
import type { ItemExtra } from "@/db/schema";
import { journey } from "@/lib/domain/foundation";
import { getUnits } from "./queries";

export async function getLivePlan(ctx: Ctx) {
  const [live] = await db.select().from(planVersions).where(and(eq(planVersions.orgId, ctx.org.id), eq(planVersions.status, "live"))).orderBy(desc(planVersions.version)).limit(1);
  return live ?? null;
}

/** The working plan with progress/status rolled up, plus live/draft state. */
export async function getPlan(ctx: Ctx) {
  const [plan, live] = await Promise.all([takePlanSnapshot(db, ctx.org.id), getLivePlan(ctx)]);
  const changes = live ? countChanges(live.snapshot as never, JSON.parse(JSON.stringify(plan))) : 0;
  return {
    ...plan,
    roll: rollup(plan),
    version: { live: live?.version ?? 0, draft: changes > 0 ? (live?.version ?? 0) + 1 : null, changes },
  };
}
export type Plan = Awaited<ReturnType<typeof getPlan>>;
export type { PlanSnapshot };

export async function getCompanyFoundation(ctx: Ctx) {
  const [f] = await db.select().from(foundations).where(and(eq(foundations.orgId, ctx.org.id), isNull(foundations.unitId)));
  if (!f) return null;
  const items = await db.select().from(foundationItems).where(eq(foundationItems.foundationId, f.id)).orderBy(asc(foundationItems.sort));
  const [ver] = await db.select().from(foundationVersions).where(eq(foundationVersions.foundationId, f.id)).orderBy(desc(foundationVersions.version)).limit(1);
  return { ...f, items, approvedVersion: ver ?? null };
}
export type Foundation = NonNullable<Awaited<ReturnType<typeof getCompanyFoundation>>>;

/** Recent events (newest first) with the actor's name. */
export async function getEvents(ctx: Ctx, limit = 100) {
  const { events, people } = await import("@/db/schema");
  const rows = await db.select({ e: events, actor: people.name }).from(events).leftJoin(people, eq(people.id, events.actorId))
    .where(eq(events.orgId, ctx.org.id)).orderBy(desc(events.createdAt)).limit(limit);
  return rows.map(({ e, actor }) => ({ id: e.id, at: e.createdAt.getTime(), actor: actor ?? "", kind: e.kind, entityType: e.entityType, section: e.section, field: e.field, before: e.before, after: e.after, version: e.version }));
}
export type { ItemExtra } from "@/db/schema";

/** Record this week's plan progress (one row per org and week, latest value wins). Called after plan changes. */
export async function recordPlanProgress(ctx: Ctx) {
  const { planSnapshots } = await import("@/db/schema");
  const { mondayOf } = await import("@/lib/domain/overview");
  const { asOfDate } = await import("@/lib/domain/heatmap");
  const plan = await getPlan(ctx);
  const week = mondayOf(asOfDate(ctx.org.settings));
  await db.insert(planSnapshots).values({ orgId: ctx.org.id, week, progress: plan.roll.plan.progress })
    .onConflictDoUpdate({ target: [planSnapshots.orgId, planSnapshots.week], set: { progress: plan.roll.plan.progress, updatedAt: new Date() } });
}

/** The ambition line (prototype vPlanner / Cascade root): "{summit year}: {target} {label} · …", owned by the top unit's lead, with the way to the ambition. */
export async function ambitionLine(ctx: Ctx, f: NonNullable<Awaited<ReturnType<typeof getCompanyFoundation>>>) {
  const amb = f.items.filter((i) => i.section === "ambition").map((i) => ({ label: i.key, base: (i.extra as ItemExtra).base ?? 0, current: (i.extra as ItemExtra).current ?? 0, target: (i.extra as ItemExtra).target ?? 0, baseLabel: "", currentLabel: "", targetLabel: i.value }));
  if (!amb.length) return null;
  const hz = f.items.filter((i) => i.section === "horizon").map((i) => ({ id: i.id, name: i.key, time: (i.extra as ItemExtra).time ?? "", budget: i.value, focus: i.text, now: !!(i.extra as ItemExtra).now }));
  const jy = journey(hz, amb);
  const root = (await getUnits(ctx.org.id)).find((u) => !u.parentId);
  return { text: `${jy.summitYear ?? ""}: ${amb.map((a) => `${a.targetLabel} ${a.label.toLowerCase()}`).join(" · ")}`, ownerId: root?.leadId ?? null, progress: jy.wayToAmbition };
}
