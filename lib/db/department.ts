import "server-only";
import { and, asc, desc, eq, isNull, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { foundations, foundationItems, foundationVersions, objectives, keyResults, pillars, events, people } from "@/db/schema";
import { departmentChecks, compareGuardrail } from "@/lib/domain/department";
import type { Ctx } from "./context";

export async function foundationFor(ctx: Ctx, unitId: string | null) {
  const [f] = await db.select().from(foundations).where(and(eq(foundations.orgId, ctx.org.id), unitId ? eq(foundations.unitId, unitId) : isNull(foundations.unitId)));
  return f ?? null;
}

/** Everything a department Foundation page shows. */
export async function getDeptStrategy(ctx: Ctx, unitId: string) {
  const [f, company] = await Promise.all([foundationFor(ctx, unitId), foundationFor(ctx, null)]);
  const [items, companyItems, ps, objs, versions] = await Promise.all([
    f ? db.select().from(foundationItems).where(eq(foundationItems.foundationId, f.id)).orderBy(asc(foundationItems.sort)) : [],
    company ? db.select().from(foundationItems).where(eq(foundationItems.foundationId, company.id)).orderBy(asc(foundationItems.sort)) : [],
    db.select().from(pillars).where(eq(pillars.orgId, ctx.org.id)).orderBy(asc(pillars.sort)),
    db.select().from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.unitId, unitId))).orderBy(asc(objectives.sort)),
    f ? db.select().from(foundationVersions).where(eq(foundationVersions.foundationId, f.id)).orderBy(desc(foundationVersions.version)) : [],
  ]);
  const krs = objs.length ? await db.select().from(keyResults).where(inArray(keyResults.objectiveId, objs.map((o) => o.id))).orderBy(asc(keyResults.sort)) : [];
  const companyObjectives = await db.select({ id: objectives.id, name: objectives.name, pillarId: objectives.pillarId }).from(objectives)
    .where(and(eq(objectives.orgId, ctx.org.id), isNull(objectives.unitId))).orderBy(asc(objectives.sort));
  const companyGuard = companyItems.filter((i) => i.section === "guardrail");
  const guardrails = items.filter((i) => i.section === "guardrail").map((g) => {
    const c = companyGuard.find((x) => x.key === g.key);
    return { id: g.id, name: g.key, company: c?.value ?? null, ours: g.value, verdict: compareGuardrail(g.key, c?.value, g.value) };
  });
  const parts = items.filter((i) => i.section === "our_part");
  const checks = departmentChecks({
    pillarIds: ps.map((p) => p.id), partPillarIds: parts.filter((p) => p.text.trim()).map((p) => p.pillarId!).filter(Boolean),
    objectives: objs, guardrails: guardrails.map((g) => ({ name: g.name, company: g.company, ours: g.ours })), charter: f?.charter ?? "",
  });
  return { foundation: f, company, items, companyItems, pillars: ps, objectives: objs, keyResults: krs, companyObjectives, guardrails, checks, versions };
}
export type DeptStrategy = Awaited<ReturnType<typeof getDeptStrategy>>;

/** All department foundations (status + version) for lists, tree and matrix. */
export async function getAllFoundations(ctx: Ctx) {
  const fs = await db.select().from(foundations).where(eq(foundations.orgId, ctx.org.id));
  const items = fs.length ? await db.select().from(foundationItems).where(and(inArray(foundationItems.foundationId, fs.map((f) => f.id)), eq(foundationItems.section, "our_part"))) : [];
  return fs.map((f) => ({ ...f, parts: items.filter((i) => i.foundationId === f.id) }));
}

/** History events for a foundation: the company (unit null) or a department. */
export async function getHistory(ctx: Ctx, unitId: string | null) {
  const rows = await db.select({ e: events, actor: people.name, initials: people.initials, color: people.color }).from(events).leftJoin(people, eq(people.id, events.actorId))
    .where(and(eq(events.orgId, ctx.org.id), unitId ? eq(events.unitId, unitId) : isNull(events.unitId)))
    .orderBy(desc(events.createdAt)).limit(300);
  return rows.filter(({ e }) => unitId || e.entityType !== "plan" || true).map(({ e, actor, initials, color }) => ({
    id: e.id, at: e.createdAt.getTime(), actor: actor ?? "", initials: initials ?? "", color: color ?? "", actorId: e.actorId,
    kind: e.kind, entityType: e.entityType, entityId: e.entityId, name: e.note, section: e.section, field: e.field, before: e.before, after: e.after, version: e.version,
  }));
}
export type HistoryEvent = Awaited<ReturnType<typeof getHistory>>[number];

/** Snapshot of a department foundation, stored on approval and used by Compare. */
export async function deptSnapshot(foundationId: string, unitId: string | null) {
  const [f] = await db.select().from(foundations).where(eq(foundations.id, foundationId));
  const items = await db.select().from(foundationItems).where(eq(foundationItems.foundationId, foundationId)).orderBy(asc(foundationItems.sort));
  const objs = unitId ? await db.select().from(objectives).where(eq(objectives.unitId, unitId)).orderBy(asc(objectives.sort)) : undefined;
  return { foundation: f, items, objectives: objs };
}
