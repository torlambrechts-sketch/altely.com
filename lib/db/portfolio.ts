import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { workspaces, allocations, people } from "@/db/schema";
import { months, load, fit, counts, healthQuad } from "@/lib/domain/portfolio";
import { asOfDate } from "@/lib/domain/heatmap";
import { canEditStrategy } from "@/lib/domain/permissions";
import { getPlan } from "./strategy";
import type { Status } from "@/lib/domain/enums";
import type { Ctx } from "./context";

/** Portfolio: workspaces in priority order with capacity fit, and each person's load per month. */
export async function portfolioVM(ctx: Ctx, includeProposed: boolean) {
  const [ws, al, ppl] = await Promise.all([
    db.select().from(workspaces).where(eq(workspaces.orgId, ctx.org.id)).orderBy(asc(workspaces.rank)),
    db.select().from(allocations).where(eq(allocations.orgId, ctx.org.id)),
    db.select().from(people).where(eq(people.orgId, ctx.org.id)),
  ]);
  const today = asOfDate(ctx.org.settings);
  const ms = months(today.slice(0, 7), 12);
  const plan = await getPlan(ctx);
  const items = ws.map((w) => ({ id: w.id, rank: w.rank, stage: w.stage, done: w.status === "completed" }));
  const cap = (id: string) => ppl.find((p) => p.id === id)?.projectCapacity ?? 60;
  const f = fit(items, al, ms, cap, includeProposed);
  const ld = load(items, al, ms, includeProposed);
  const name = (who: string) => (who.startsWith("@") ? who.slice(1) : ppl.find((p) => p.id === who)?.name ?? "");
  const pmap = Object.fromEntries(ppl.map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color, title: p.title }]));
  return {
    today, months: ms, people: pmap, me: ctx.me.id, canApprove: canEditStrategy(ctx.actor),
    items: ws.map((w) => {
      const issues = f[w.id];
      const state: "fit" | "over" | "hire" | "skip" = !issues ? "skip" : issues.some((i) => !("role" in i)) ? "over" : issues.length ? "hire" : "fit";
      const tone: Status = state === "over" ? "off_track" : state === "hire" ? "at_risk" : state === "fit" ? "on_track" : "not_started";
      return {
        id: w.id, name: w.name, type: w.type, stage: w.stage, rank: w.rank, parentId: w.parentId, ownerId: w.ownerId, start: w.start, end: w.end, state, tone,
        code: w.code, status: w.status, milestones: w.milestones, baselineEnd: w.baselineEnd, gate: w.gate,
        health: healthQuad({ end: w.end, baselineEnd: w.baselineEnd, milestones: w.milestones, budget: w.budget ?? null, fit: state }, today),
        initiative: plan.initiatives.find((i) => w.links.includes(`initiative:${i.id}`))?.name ?? null,
        included: counts(items.find((i) => i.id === w.id)!, includeProposed),
        issues: (issues ?? []).map((i) => ({ who: name(i.who), month: i.month, role: "role" in i, value: "value" in i ? i.value : null, cap: "cap" in i ? i.cap : null })),
      };
    }),
    load: Object.entries(ld).map(([who, row]) => ({ id: who, name: name(who), role: who.startsWith("@"), cap: who.startsWith("@") ? 0 : cap(who), months: row }))
      .sort((a, b) => Number(b.role) - Number(a.role) || Math.max(...Object.values(b.months)) / (b.cap || 1) - Math.max(...Object.values(a.months)) / (a.cap || 1)),
  };
}
export type PortfolioVM = Awaited<ReturnType<typeof portfolioVM>>;

/** One workspace with its tasks, sprints, people and allocations (workspace detail). */
export async function workspaceVM(ctx: Ctx, id: string) {
  const { tasks, sprints, initiatives } = await import("@/db/schema");
  const { and } = await import("drizzle-orm");
  const [w] = await db.select().from(workspaces).where(and(eq(workspaces.orgId, ctx.org.id), eq(workspaces.id, id)));
  if (!w) return null;
  const [ts, sps, al, ppl, ini] = await Promise.all([
    db.select().from(tasks).where(and(eq(tasks.orgId, ctx.org.id), eq(tasks.workspaceId, id))),
    db.select().from(sprints).where(and(eq(sprints.orgId, ctx.org.id), eq(sprints.workspaceId, id))),
    db.select().from(allocations).where(and(eq(allocations.orgId, ctx.org.id), eq(allocations.workspaceId, id))),
    db.select().from(people).where(eq(people.orgId, ctx.org.id)),
    w.initiativeId ? db.select().from(initiatives).where(eq(initiatives.id, w.initiativeId)) : [],
  ]);
  return {
    workspace: { id: w.id, name: w.name, purpose: w.purpose, status: w.status, stage: w.stage, type: w.type, start: w.start, end: w.end, ownerId: w.ownerId, initiative: ini[0] ? { id: ini[0].id, name: ini[0].name } : null },
    tasks: ts.map((x) => ({ id: x.id, name: x.name, ownerId: x.ownerId, status: x.status, due: x.due })),
    sprints: sps.map((x) => ({ id: x.id, name: x.name, status: x.status, start: x.start, end: x.end, goal: x.goal })),
    allocations: al.map((a) => ({ id: a.id, personId: a.personId, role: a.role, pct: a.pct, from: a.from, to: a.to })),
    people: Object.fromEntries(ppl.map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color }])),
  };
}

/** Initiative project view: the initiative, what it serves, the workspaces and tasks that deliver it, its risks and dependencies. */
export async function initiativeVM(ctx: Ctx, id: string) {
  const s = await import("@/db/schema");
  const { and, or } = await import("drizzle-orm");
  const { initiativeTone } = await import("@/lib/domain/progress");
  const { riskScore, riskTone } = await import("@/lib/domain/governance");
  const [i] = await db.select().from(s.initiatives).where(and(eq(s.initiatives.orgId, ctx.org.id), eq(s.initiatives.id, id)));
  if (!i) return null;
  const [obj, kr, ws, ts, rs, deps, ppl] = await Promise.all([
    db.select().from(s.objectives).where(eq(s.objectives.id, i.objectiveId)),
    i.keyResultId ? db.select().from(s.keyResults).where(eq(s.keyResults.id, i.keyResultId)) : [],
    db.select().from(workspaces).where(and(eq(workspaces.orgId, ctx.org.id), eq(workspaces.initiativeId, id))),
    db.select().from(s.tasks).where(and(eq(s.tasks.orgId, ctx.org.id), eq(s.tasks.initiativeId, id))),
    db.select().from(s.risks).where(and(eq(s.risks.orgId, ctx.org.id), eq(s.risks.linkType, "initiative"), eq(s.risks.linkId, id))),
    db.select().from(s.dependencies).where(and(eq(s.dependencies.orgId, ctx.org.id), or(eq(s.dependencies.fromId, id), eq(s.dependencies.toId, id)))),
    db.select().from(people).where(eq(people.orgId, ctx.org.id)),
  ]);
  const inis = deps.length ? await db.select({ id: s.initiatives.id, name: s.initiatives.name }).from(s.initiatives).where(eq(s.initiatives.orgId, ctx.org.id)) : [];
  const taskNames = Object.fromEntries((deps.length ? await db.select({ id: s.tasks.id, name: s.tasks.name }).from(s.tasks).where(eq(s.tasks.orgId, ctx.org.id)) : []).map((x) => [x.id, x.name]));
  const label = (type: string, x: string) => (type === "initiative" ? inis.find((y) => y.id === x)?.name : taskNames[x]) ?? "";
  return {
    initiative: { id: i.id, name: i.name, ownerId: i.ownerId, status: i.status, tone: initiativeTone(i.status), progress: i.progress, start: i.start, due: i.due, objective: obj[0]?.name ?? "", keyResult: kr[0]?.name ?? null },
    workspaces: ws.map((w) => ({ id: w.id, name: w.name, stage: w.stage, start: w.start, end: w.end })),
    tasks: ts.map((x) => ({ id: x.id, name: x.name, ownerId: x.ownerId, status: x.status, due: x.due })),
    risks: rs.map((r) => ({ id: r.id, name: r.name, score: riskScore(r), tone: riskTone(riskScore(r)), mitigation: r.mitigation })),
    dependencies: deps.map((d) => ({ id: d.id, kind: d.kind, status: d.status, note: d.note, other: d.fromId === id ? label(d.toType, d.toId) : label(d.fromType, d.fromId), outgoing: d.fromId === id })),
    people: Object.fromEntries(ppl.map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color }])),
  };
}
export type InitiativeVM = NonNullable<Awaited<ReturnType<typeof initiativeVM>>>;
