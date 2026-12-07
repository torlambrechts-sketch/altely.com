import "server-only";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { goals, comments, shoutouts, templates, workspaces, sprints, tasks, keyResults, objectives, foundations, foundationItems, members } from "@/db/schema";
import { getPeople, getUnits } from "./queries";
import { goalProgress } from "@/lib/domain/fiveAnswers";
import { goalHealth, smartChecks, managerOf } from "@/lib/domain/goals";
import { asOfDate } from "@/lib/domain/heatmap";
import { sprintDay, sprintPoints } from "@/lib/domain/myWork";
import { descendantIds } from "@/lib/domain/units";
import type { Ctx } from "./context";

const personMap = async (ctx: Ctx) => Object.fromEntries((await getPeople(ctx.org.id)).map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color, title: p.title }]));

/** People whose work the signed-in person sees as "team": everyone in units they lead (admins: everyone). */
export async function myTeam(ctx: Ctx): Promise<string[]> {
  const [units, people] = await Promise.all([getUnits(ctx.org.id), getPeople(ctx.org.id)]);
  if (ctx.actor.isAdmin) return people.map((p) => p.id);
  const ids = new Set(ctx.actor.leadOf.flatMap((u) => descendantIds(units, u)));
  const rows = ids.size ? await db.select({ p: members.personId, u: members.unitId }).from(members).where(eq(members.orgId, ctx.org.id)) : [];
  return [...new Set([ctx.me.id, ...rows.filter((r) => ids.has(r.u)).map((r) => r.p)])];
}

/** Five answers for a Home view (whole org, a department's plan, or the signed-in person's own items). */
/** Individual goals (prototype vGoals, teamGoals): every person's goals with status, SMART checks and link, and who reports to whom. */
export async function goalsVM(ctx: Ctx) {
  const today = asOfDate(ctx.org.settings);
  const [gs, units, krs, objs, ppl, mem] = await Promise.all([
    db.select().from(goals).where(eq(goals.orgId, ctx.org.id)).orderBy(asc(goals.createdAt)),
    getUnits(ctx.org.id), db.select().from(keyResults).where(eq(keyResults.orgId, ctx.org.id)).orderBy(asc(keyResults.sort)),
    db.select().from(objectives).where(eq(objectives.orgId, ctx.org.id)), getPeople(ctx.org.id),
    db.select({ personId: members.personId, unitId: members.unitId, isPrimary: members.isPrimary }).from(members).where(eq(members.orgId, ctx.org.id)),
  ]);
  const perPerson = (pid: string) => gs.filter((g) => g.personId === pid).length;
  const rows = gs.map((g) => {
    const progress = goalProgress(g.metric);
    const smart = smartChecks({ name: g.name, kind: g.kind, keyResultId: g.keyResultId, due: g.due, metric: g.metric });
    return { id: g.id, personId: g.personId, name: g.name, kind: g.kind, keyResultId: g.keyResultId, due: g.due, metric: g.metric, progress, status: goalHealth(progress, g.due, today), smart: { passed: smart.passed, total: smart.total }, kr: krs.find((k) => k.id === g.keyResultId)?.name ?? null };
  });
  const home = (pid: string) => mem.find((m) => m.personId === pid && m.isPrimary)?.unitId ?? mem.find((m) => m.personId === pid)?.unitId ?? units.find((u) => u.leadId === pid)?.id ?? null;
  const reportsTo = Object.fromEntries(ppl.map((p) => [p.id, managerOf(p.id, home(p.id), units)]));
  const krOptions = krs.map((k) => {
    const unitId = objs.find((o) => o.id === k.objectiveId)?.unitId;
    const unit = unitId ? units.find((u) => u.id === unitId)?.name : null;
    return { value: k.id, label: unit ? `${k.name} · ${unit}` : k.name };
  });
  // Header summary per person (prototype vGoals header).
  const summaries = Object.fromEntries(ppl.map((p) => {
    const gsP = rows.filter((g) => g.personId === p.id);
    return [p.id, { n: gsP.length, avg: gsP.length ? Math.round(gsP.reduce((a, g) => a + g.progress, 0) / gsP.length) : 0, linked: gsP.filter((g) => g.keyResultId).length, ok: gsP.filter((g) => g.smart.passed === g.smart.total).length, risk: gsP.filter((g) => g.status === "at_risk" || g.status === "off_track").length }];
  }));
  return {
    goals: rows, krOptions, reportsTo, today, summaries,
    people: Object.fromEntries(ppl.filter((p) => p.status !== "inactive").map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color, title: p.title, goals: perPerson(p.id) }])),
  };
}
export type GoalsVM = Awaited<ReturnType<typeof goalsVM>>;

/** My work: context ribbon numbers and the threads that mention me. */
/**
 * Work › My work (prototype vMyWork): the person's tasks with their sprint and workspace, active sprints they work in
 * (day and points), their workspaces, and the mentions of the signed-in person. `asId` = "Viewing as" (defaults to me).
 */
export async function myWorkVM(ctx: Ctx, asId?: string | null) {
  const [cs, ts, sps, wss, ppl] = await Promise.all([
    db.select().from(comments).where(eq(comments.orgId, ctx.org.id)).orderBy(asc(comments.createdAt)),
    db.select().from(tasks).where(eq(tasks.orgId, ctx.org.id)),
    db.select().from(sprints).where(eq(sprints.orgId, ctx.org.id)).orderBy(asc(sprints.start)),
    db.select().from(workspaces).where(eq(workspaces.orgId, ctx.org.id)).orderBy(asc(workspaces.rank)),
    getPeople(ctx.org.id),
  ]);
  const today = asOfDate(ctx.org.settings);
  const me = asId && ppl.some((p) => p.id === asId) ? asId : ctx.me.id;
  const taskName = Object.fromEntries(ts.map((t) => [t.id, t.name]));
  const krRows = await db.select({ id: keyResults.id, name: keyResults.name }).from(keyResults).where(eq(keyResults.orgId, ctx.org.id));
  const krName = Object.fromEntries(krRows.map((k) => [k.id, k.name]));
  const thread = (root: string) => cs.filter((c) => c.id === root || c.parentId === root).map((c) => ({ id: c.id, authorId: c.authorId, body: c.body, at: c.createdAt.getTime() }));
  const mentions = cs.filter((c) => c.mentions.includes(ctx.me.id) && c.authorId !== ctx.me.id).reverse().map((c) => {
    const root = c.parentId ?? c.id;
    return { id: c.id, root, authorId: c.authorId, body: c.body, at: c.createdAt.getTime(), on: c.targetType === "key_result" ? krName[c.targetId] ?? "" : taskName[c.targetId] ?? "", onType: c.targetType, thread: thread(root) };
  });
  const mine = ts.filter((t) => t.ownerId === me);
  const active = sps.filter((s) => s.status === "active" && mine.some((t) => t.sprintId === s.id));
  const myWs = wss.filter((w) => w.ownerId === me || mine.some((t) => t.workspaceId === w.id));
  return {
    today, me, people: await personMap(ctx), mentions,
    tasks: mine.map((t) => ({ id: t.id, name: t.name, status: t.status, due: t.due, focusOn: t.focusOn, estimate: t.estimate, doneOn: t.status === "done" ? t.updatedAt.toISOString().slice(0, 10) : null,
      sprintId: t.sprintId, workspaceId: t.workspaceId, initiativeId: t.initiativeId })),
    sprints: active.map((s) => ({ id: s.id, name: s.name, day: sprintDay(s.start, s.end, today), points: sprintPoints(ts.filter((t) => t.sprintId === s.id)) })),
    workspaces: myWs.map((w) => ({ id: w.id, name: w.name, status: w.status })),
    /** Every sprint and workspace name, for the chips on tasks. */
    names: { sprints: Object.fromEntries(sps.map((s) => [s.id, s.name])), workspaces: Object.fromEntries(wss.map((w) => [w.id, w.name])) },
  };
}
export type MyWorkVM = Awaited<ReturnType<typeof myWorkVM>>;

export async function templatesVM(ctx: Ctx) {
  return db.select().from(templates).where(eq(templates.orgId, ctx.org.id)).orderBy(asc(templates.type), asc(templates.name));
}

export async function workVM(ctx: Ctx) {
  const [ws, sps, ts, people, units] = await Promise.all([
    db.select().from(workspaces).where(eq(workspaces.orgId, ctx.org.id)).orderBy(asc(workspaces.start)),
    db.select().from(sprints).where(eq(sprints.orgId, ctx.org.id)).orderBy(desc(sprints.start)),
    db.select().from(tasks).where(eq(tasks.orgId, ctx.org.id)).orderBy(asc(tasks.due)),
    personMap(ctx), getUnits(ctx.org.id),
  ]);
  const done = (list: typeof ts) => (list.length ? Math.round((list.filter((t) => t.status === "done").length / list.length) * 100) : 0);
  return {
    workspaces: ws.map((w) => ({ ...w, tasks: ts.filter((t) => t.workspaceId === w.id).length, progress: done(ts.filter((t) => t.workspaceId === w.id)) })),
    sprints: sps.map((s) => ({ ...s, team: units.find((u) => u.id === s.unitId)?.name ?? "", workspace: ws.find((w) => w.id === s.workspaceId)?.name ?? "", tasks: ts.filter((t) => t.sprintId === s.id).length, progress: done(ts.filter((t) => t.sprintId === s.id)) })),
    tasks: ts.map((t) => ({ id: t.id, name: t.name, ownerId: t.ownerId, status: t.status, priority: t.priority, due: t.due, workspaceId: t.workspaceId, sprintId: t.sprintId })),
    people,
  };
}

/** Values with behaviours, how often each is recognised, and recent shout-outs. */
export async function valuesVM(ctx: Ctx) {
  const [fs] = await db.select().from(foundations).where(and(eq(foundations.orgId, ctx.org.id), isNull(foundations.unitId)));
  const values = fs ? await db.select().from(foundationItems).where(and(eq(foundationItems.foundationId, fs.id), eq(foundationItems.section, "value"))).orderBy(asc(foundationItems.sort)) : [];
  const so = await db.select().from(shoutouts).where(eq(shoutouts.orgId, ctx.org.id)).orderBy(desc(shoutouts.createdAt));
  return {
    values: values.map((v) => ({ id: v.id, name: v.key, behaviour: v.text, count: so.filter((s) => s.valueId === v.id).length })),
    shoutouts: so.map((s) => ({ id: s.id, fromId: s.fromId, toId: s.toId, valueId: s.valueId, text: s.text, at: s.createdAt.getTime() })),
  };
}

/** Home dashboard tabs: key results, tasks and check-ins for the view's scope (my items, a department's plan, or the people in a unit). */
