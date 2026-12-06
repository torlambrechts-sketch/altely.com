import "server-only";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { goals, comments, shoutouts, templates, workspaces, sprints, tasks, keyResults, objectives, foundations, foundationItems, members } from "@/db/schema";
import { getPeople, getUnits } from "./queries";
import { executionVM } from "./execution";
import { fiveAnswers, goalProgress, goalStatus } from "@/lib/domain/fiveAnswers";
import { descendantIds } from "@/lib/domain/units";
import type { Ctx } from "./context";
import type { HomeView } from "@/lib/domain/units";
import type { InboxType } from "@/lib/domain/enums";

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
export async function fiveAnswersVM(ctx: Ctx, view: HomeView, deptId: string | null) {
  const d = await executionVM(ctx, view === "organization" || view === "my" ? null : deptId);
  const mine = view === "my";
  const krs = d.plan.keyResults.filter((k) => !mine || k.ownerId === ctx.me.id);
  const objIds = new Set(krs.map((k) => k.objectiveId));
  return fiveAnswers({
    objectives: d.plan.objectives.filter((o) => !mine || objIds.has(o.id) || o.ownerId === ctx.me.id),
    keyResults: krs,
    initiatives: d.plan.initiatives.filter((i) => !mine || i.ownerId === ctx.me.id),
    kpis: d.kpis.filter((k) => !mine || k.ownerId === ctx.me.id),
  });
}

export type InboxItem = { id: string; type: InboxType; title: string; context: string; href: string; at: number; assigneeId: string };

/** Inbox: approvals waiting, check-ins due, mentions and open tasks — for me, or my team. */
export async function inboxVM(ctx: Ctx, slug: string) {
  const team = await myTeam(ctx);
  const [units, exec, ms, ts, fs] = await Promise.all([
    getUnits(ctx.org.id), executionVM(ctx, null),
    db.select().from(comments).where(eq(comments.orgId, ctx.org.id)).orderBy(desc(comments.createdAt)),
    db.select().from(tasks).where(eq(tasks.orgId, ctx.org.id)),
    db.select().from(foundations).where(and(eq(foundations.orgId, ctx.org.id), eq(foundations.status, "sent"))),
  ]);
  const items: InboxItem[] = [];
  for (const f of fs) if (f.approverId && team.includes(f.approverId)) {
    const u = units.find((x) => x.id === f.unitId);
    items.push({ id: `appr-${f.id}`, type: "approval", title: u?.name ?? "", context: `v${f.version}`, href: `/${slug}/strategy/foundation?unit=${f.unitId}`, at: f.updatedAt.getTime(), assigneeId: f.approverId });
  }
  for (const k of exec.krs) if (k.due && k.ownerId && team.includes(k.ownerId)) items.push({ id: `ck-${k.id}`, type: "check_in", title: k.name, context: k.objective, href: `/${slug}/strategy/check-ins`, at: k.lastAt ?? 0, assigneeId: k.ownerId });
  for (const c of ms) for (const p of c.mentions) if (team.includes(p) && p !== c.authorId) items.push({ id: `m-${c.id}-${p}`, type: "mention", title: c.body, context: "", href: `/${slug}/my-work?thread=${c.parentId ?? c.id}`, at: c.createdAt.getTime(), assigneeId: p });
  for (const t of ts) if (t.status !== "done" && t.ownerId && team.includes(t.ownerId)) items.push({ id: `t-${t.id}`, type: "task", title: t.name, context: t.due ?? "", href: `/${slug}/work/tasks`, at: t.due ? new Date(t.due).getTime() : 0, assigneeId: t.ownerId });
  return { items: items.sort((a, b) => b.at - a.at), people: await personMap(ctx), team };
}

/** Goals for me and my team, plus the key-result picker (department KRs labelled with their unit). */
export async function goalsVM(ctx: Ctx) {
  const [team, gs, units, krs, objs] = await Promise.all([
    myTeam(ctx), db.select().from(goals).where(eq(goals.orgId, ctx.org.id)).orderBy(asc(goals.createdAt)),
    getUnits(ctx.org.id), db.select().from(keyResults).where(eq(keyResults.orgId, ctx.org.id)).orderBy(asc(keyResults.sort)),
    db.select().from(objectives).where(eq(objectives.orgId, ctx.org.id)),
  ]);
  const start = new Date(`${new Date().getFullYear()}-01-01`);
  const rows = gs.filter((g) => team.includes(g.personId)).map((g) => ({
    id: g.id, personId: g.personId, name: g.name, kind: g.kind, keyResultId: g.keyResultId, due: g.due, metric: g.metric,
    progress: goalProgress(g.metric), status: goalStatus(g.metric, g.due, start),
    kr: krs.find((k) => k.id === g.keyResultId)?.name ?? null,
  }));
  const krOptions = krs.map((k) => {
    const unitId = objs.find((o) => o.id === k.objectiveId)?.unitId;
    const unit = unitId ? units.find((u) => u.id === unitId)?.name : null;
    return { value: k.id, label: unit ? `${k.name} · ${unit}` : k.name };
  });
  return { mine: rows.filter((g) => g.personId === ctx.me.id), team: rows.filter((g) => g.personId !== ctx.me.id), krOptions, people: await personMap(ctx) };
}

/** My work: context ribbon numbers and the threads that mention me. */
export async function myWorkVM(ctx: Ctx) {
  const [cs, ts, exec, units] = await Promise.all([
    db.select().from(comments).where(eq(comments.orgId, ctx.org.id)).orderBy(asc(comments.createdAt)),
    db.select().from(tasks).where(eq(tasks.orgId, ctx.org.id)),
    executionVM(ctx, null), getUnits(ctx.org.id),
  ]);
  const krName = Object.fromEntries(exec.plan.keyResults.map((k) => [k.id, k.name]));
  const taskName = Object.fromEntries(ts.map((t) => [t.id, t.name]));
  const thread = (root: string) => cs.filter((c) => c.id === root || c.parentId === root).map((c) => ({ id: c.id, authorId: c.authorId, body: c.body, at: c.createdAt.getTime() }));
  const mentions = cs.filter((c) => c.mentions.includes(ctx.me.id) && c.authorId !== ctx.me.id).reverse().map((c) => {
    const root = c.parentId ?? c.id;
    return { id: c.id, root, authorId: c.authorId, body: c.body, at: c.createdAt.getTime(), on: c.targetType === "key_result" ? krName[c.targetId] ?? "" : taskName[c.targetId] ?? "", onType: c.targetType, thread: thread(root) };
  });
  const myUnits = units.filter((u) => u.leadId === ctx.me.id).map((u) => u.name);
  return {
    ribbon: { units: myUnits, krs: exec.krs.filter((k) => k.ownerId === ctx.me.id).length, due: exec.krs.filter((k) => k.ownerId === ctx.me.id && k.due).length, tasks: ts.filter((t) => t.ownerId === ctx.me.id && t.status !== "done").length, mentions: mentions.length },
    mentions, people: await personMap(ctx),
  };
}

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
export async function dashboardData(ctx: Ctx, view: HomeView, deptId: string | null, unitPeople: string[]) {
  const [exec, ts, people] = await Promise.all([executionVM(ctx, view === "department" || view === "team" ? deptId : null), db.select().from(tasks).where(eq(tasks.orgId, ctx.org.id)).orderBy(asc(tasks.due)), personMap(ctx)]);
  const mine = view === "my";
  const scopePeople = new Set(mine ? [ctx.me.id] : unitPeople);
  const byPerson = (id: string | null) => (view === "organization" ? true : !!id && scopePeople.has(id));
  return {
    krs: exec.krs.filter((k) => (mine || view === "team" ? byPerson(k.ownerId) : true)).map((k) => ({ id: k.id, name: k.name, objective: k.objective, ownerId: k.ownerId, status: k.status, progress: k.progress })),
    tasks: ts.filter((x) => x.status !== "done" && byPerson(x.ownerId)).map((x) => ({ id: x.id, name: x.name, ownerId: x.ownerId, status: x.status, due: x.due })),
    checkIns: exec.checkIns.filter((c) => (mine ? c.authorId === ctx.me.id : true)).map((c) => ({ id: c.id, at: c.at, authorId: c.authorId, status: c.status, target: c.target, note: c.note })),
    people,
  };
}
